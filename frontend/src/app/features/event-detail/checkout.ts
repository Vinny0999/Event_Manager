import { ChangeDetectionStrategy, Component, ElementRef, OnDestroy, computed, inject, input, output, signal, viewChild } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { ApiFailure } from '../../core/api';
import { Auth } from '../../core/auth';
import { downloadCalendarFile } from '../../core/calendar';
import { PaymentConfig, TicketsApi } from '../../core/data';
import { EventWhenPipe, PricePipe } from '../../core/format';
import { EventSummary, Ticket, TicketType } from '../../core/models';
import { CardForm, StripeLoader } from '../../core/stripe';
import { Field, phoneNumber, showServerErrors } from '../../shared/field';
import { Icon } from '../../shared/icon';
import { Pass } from '../../shared/pass';
import { Sheet } from '../../shared/sheet';

type Step = 'details' | 'payment' | 'done';

@Component({
  selector: 'app-checkout',
  imports: [EventWhenPipe, Field, Icon, Pass, PricePipe, ReactiveFormsModule, RouterLink, Sheet],
  templateUrl: './checkout.html',
  styleUrl: './checkout.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class Checkout implements OnDestroy {
  readonly event = input.required<EventSummary>();
  readonly type = input.required<TicketType | undefined>();
  readonly quantity = input.required<number>();
  /** Seats were taken or given back, so counts on the page are out of date. */
  readonly changed = output<void>();

  private readonly api = inject(TicketsApi);
  private readonly auth = inject(Auth);
  private readonly stripe = inject(StripeLoader);
  private readonly sheet = viewChild.required(Sheet);
  private readonly cardTarget = viewChild<ElementRef<HTMLElement>>('card');
  private cardForm?: CardForm;

  protected readonly step = signal<Step>('details');
  protected readonly busy = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly payments = signal<PaymentConfig | null>(null);
  protected readonly cardReady = signal(false);
  protected readonly ticket = signal<Ticket | null>(null);
  // Fixed when the sheet opens, because buying changes the counts behind it.
  protected readonly order = signal<{ type: TicketType; quantity: number } | null>(null);
  protected readonly total = computed(() => (this.order()?.type.price ?? 0) * (this.order()?.quantity ?? 0));

  protected readonly minutesHeld = computed(() => {
    const ticket = this.ticket();
    return ticket?.reservedUntil ? Math.round((Date.parse(ticket.reservedUntil) - Date.parse(ticket.createdAt)) / 60000) : 0;
  });

  protected readonly form = inject(FormBuilder).nonNullable.group({
    firstName: ['', [Validators.required, Validators.maxLength(50)]],
    lastName: ['', [Validators.required, Validators.maxLength(50)]],
    email: ['', [Validators.required, Validators.email]],
    phone: ['', phoneNumber]
  });

  open(): void {
    const type = this.type();
    if (!type) return;
    const user = this.auth.user();
    this.form.reset({ firstName: user?.firstName, lastName: user?.lastName, email: user?.email, phone: user?.phone ?? '' });
    this.order.set({ type, quantity: this.quantity() });
    this.step.set('details');
    this.error.set(null);
    this.ticket.set(null);
    this.sheet().open();
  }

  protected reserve(): Promise<void> {
    this.form.markAllAsTouched();
    if (this.form.invalid) return Promise.resolve();
    const order = this.order()!;

    return this.attempt(async () => {
      if (this.total() > 0) this.payments.set(await firstValueFrom(this.api.paymentConfig()));
      const ticket = await firstValueFrom(this.api.purchase({
        eventId: this.event()._id, ticketTypeId: order.type._id, quantity: order.quantity, attendeeInfo: this.form.getRawValue()
      }));
      this.ticket.set(ticket);
      this.changed.emit();

      if (ticket.status === 'confirmed') {
        this.step.set('done');
        return;
      }
      this.step.set('payment');
      if (this.payments()?.mode === 'stripe') await this.showCardForm();
    });
  }

  protected showCardForm(): Promise<void> {
    return this.attempt(async () => {
      this.cardReady.set(false);
      const { clientSecret } = await firstValueFrom(this.api.createIntent(this.ticket()!._id));
      this.cardForm?.destroy();
      this.cardForm = await this.stripe.openCardForm(this.payments()!.publishableKey ?? '', clientSecret, this.cardTarget()!.nativeElement);
      this.cardReady.set(true);
    });
  }

  protected pay(): Promise<void> {
    return this.attempt(async () => {
      const ticket = this.payments()?.mode === 'stripe'
        ? await firstValueFrom(this.api.confirmPayment(await this.cardForm!.pay()))
        : await firstValueFrom(this.api.confirmDemo(this.ticket()!._id));
      this.ticket.set(ticket);
      this.step.set('done');
    });
  }

  /** Closing before paying gives the seats back straight away. */
  protected onClosed(): void {
    const ticket = this.ticket();
    this.cardForm?.destroy();
    this.cardForm = undefined;
    if (ticket?.status !== 'pending') return;
    // If this fails, the reservation still runs out by itself.
    this.api.cancel(ticket._id).subscribe({ next: () => this.changed.emit(), error: () => undefined });
  }

  protected addToCalendar(): void {
    downloadCalendarFile(this.ticket()!);
  }

  ngOnDestroy(): void {
    this.cardForm?.destroy();
  }

  private async attempt(work: () => Promise<void>): Promise<void> {
    this.busy.set(true);
    this.error.set(null);
    try {
      await work();
    } catch (error) {
      if (!showServerErrors(this.form, error instanceof ApiFailure ? this.localFields(error) : error)) {
        this.error.set((error as Error).message);
      }
    } finally {
      this.busy.set(false);
    }
  }

  /** The API reports "attendeeInfo.email"; the form calls it "email". */
  private localFields(failure: ApiFailure): ApiFailure {
    const fields = Object.entries(failure.fields).map(([path, message]) => [path.replace('attendeeInfo.', ''), message]);
    return new ApiFailure(failure.message, failure.status, Object.fromEntries(fields));
  }
}
