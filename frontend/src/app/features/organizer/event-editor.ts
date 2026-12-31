import { ChangeDetectionStrategy, Component, DestroyRef, computed, effect, inject, input, signal } from '@angular/core';
import { rxResource, toSignal } from '@angular/core/rxjs-interop';
import { AbstractControl, FormBuilder, ReactiveFormsModule, ValidationErrors, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { CategoriesApi, EventsApi } from '../../core/data';
import { fromLocalInput, toLocalInput, zoneName } from '../../core/format';
import { EventDetails, EventStatus, TicketType } from '../../core/models';
import { Toasts } from '../../core/toasts';
import { Empty } from '../../shared/async-state';
import { Field, showServerErrors } from '../../shared/field';
import { Icon } from '../../shared/icon';
import { Pass } from '../../shared/pass';

const MAX_IMAGE_SIZE = 5 * 1024 * 1024;

const endsAfterStart = (group: AbstractControl): ValidationErrors | null => {
  const { start, end } = group.value;
  return start && end && end <= start ? { endBeforeStart: true } : null;
};

@Component({
  selector: 'app-event-editor',
  imports: [Empty, Field, Icon, Pass, ReactiveFormsModule, RouterLink],
  templateUrl: './event-editor.html',
  styleUrl: './event-editor.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class EventEditor {
  /** Present when editing, absent when creating. */
  readonly id = input<string>();

  private readonly events = inject(EventsApi);
  private readonly categoriesApi = inject(CategoriesApi);
  private readonly forms = inject(FormBuilder).nonNullable;
  private readonly router = inject(Router);
  private readonly toasts = inject(Toasts);

  protected readonly existing = rxResource({ params: () => this.id(), stream: ({ params }) => this.events.get(params) });
  private readonly categoryList = rxResource({ stream: () => this.categoriesApi.all() });
  protected readonly categories = computed(() => (this.categoryList.hasValue() ? this.categoryList.value() : []));

  protected readonly zones = Intl.supportedValuesOf('timeZone').map((id) => ({ id, name: id.replaceAll('_', ' ') }));
  protected readonly zoneName = zoneName;
  protected readonly busy = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly image = signal<{ file: File; url: string } | null>(null);
  protected readonly dates = this.forms.group({
    start: ['', Validators.required],
    end: ['', Validators.required],
    timezone: [Intl.DateTimeFormat().resolvedOptions().timeZone, Validators.required]
  }, { validators: endsAfterStart });

  protected readonly form = this.forms.group({
    title: ['', [Validators.required, Validators.minLength(3), Validators.maxLength(100)]],
    shortDescription: ['', Validators.maxLength(200)],
    description: ['', [Validators.required, Validators.minLength(10), Validators.maxLength(2000)]],
    category: ['', Validators.required],
    venue: this.forms.group({
      name: ['', Validators.required],
      address: this.forms.group({ street: '', city: ['', Validators.required], country: ['', Validators.required] })
    }),
    dateTime: this.dates,
    ticketTypes: this.forms.array([this.ticketType()]),
    features: this.forms.group({ allowRefunds: false, refundPolicy: ['', Validators.maxLength(300)] }),
    visibility: 'public'
  });

  private readonly value = toSignal(this.form.valueChanges, { initialValue: this.form.value });
  /** The pass fills in as the organizer types. */
  protected readonly preview = computed(() => {
    const { title, venue, dateTime, category } = this.value();
    const chosen = this.categories().find(({ _id }) => _id === category);
    const zone = dateTime?.timezone || 'UTC';
    const instant = (local?: string) => (local ? fromLocalInput(local, zone) : new Date(Date.now() + 7 * 86400000).toISOString());
    const image = this.image();
    return {
      title: title || 'Your event',
      category: chosen ?? { _id: '', name: '', slug: '', icon: 'category', color: '#6e6e73' },
      images: image ? [{ url: image.url, isPrimary: true }] : this.current()?.images ?? [],
      venue: { name: venue?.name || 'Venue', address: { city: venue?.address?.city || 'City', country: '' } },
      dateTime: { start: instant(dateTime?.start), end: instant(dateTime?.end), timezone: zone }
    };
  });
  private readonly current = computed(() => (this.existing.hasValue() ? this.existing.value() : undefined));
  protected readonly isPublished = computed(() => this.current()?.status === 'published');

  constructor() {
    effect(() => {
      const event = this.current();
      if (event) this.fill(event);
    });
    inject(DestroyRef).onDestroy(() => this.releaseImage());
  }

  protected get ticketTypes() {
    return this.form.controls.ticketTypes;
  }

  protected addTicketType(): void {
    this.ticketTypes.push(this.ticketType());
  }

  protected chooseImage(field: HTMLInputElement): void {
    const file = field.files?.[0];
    field.value = '';
    if (!file) return;
    if (file.size > MAX_IMAGE_SIZE) {
      this.toasts.show('That image is larger than 5 MB. Choose a smaller one.');
      return;
    }
    this.releaseImage();
    this.image.set({ file, url: URL.createObjectURL(file) });
  }

  protected removeImage(): void {
    this.releaseImage();
    this.image.set(null);
  }

  protected save(status: EventStatus): void {
    this.form.markAllAsTouched();
    if (this.form.invalid) {
      this.error.set('Some details are missing. Check the fields marked in red.');
      return;
    }
    this.busy.set(true);
    this.error.set(null);
    this.events.save(this.id() ?? null, this.toFormData(status)).subscribe({
      next: (event) => {
        this.toasts.show(status === 'published' && !this.isPublished() ? 'Published. Tickets are on sale.' : 'Saved');
        void this.router.navigate(['/organizer/events', event._id]);
      },
      error: (failure: Error) => {
        this.busy.set(false);
        showServerErrors(this.form, failure);
        this.error.set(failure.message);
      }
    });
  }

  private ticketType(type?: TicketType) {
    return this.forms.group({
      _id: type?._id ?? '',
      sold: type?.sold ?? 0,
      name: [type?.name ?? '', Validators.required],
      description: type?.description ?? '',
      price: [type?.price ?? 0, [Validators.required, Validators.min(0)]],
      quantity: [type?.quantity ?? 100, [Validators.required, Validators.min(Math.max(1, type?.sold ?? 1))]],
      maxPerUser: [type?.maxPerUser ?? 6, [Validators.required, Validators.min(1)]]
    });
  }

  private fill(event: EventDetails): void {
    const { timezone, start, end } = event.dateTime;
    this.ticketTypes.clear({ emitEvent: false });
    for (const type of event.ticketTypes) this.ticketTypes.push(this.ticketType(type), { emitEvent: false });
    this.form.patchValue({
      title: event.title,
      shortDescription: event.shortDescription ?? '',
      description: event.description,
      category: event.category._id,
      venue: event.venue,
      dateTime: { timezone, start: toLocalInput(start, timezone), end: toLocalInput(end, timezone) },
      features: { allowRefunds: event.features?.allowRefunds ?? false, refundPolicy: event.features?.refundPolicy ?? '' },
      visibility: event.visibility
    });
  }

  private toFormData(status: EventStatus): FormData {
    const { dateTime, ticketTypes, features, venue, ...text } = this.form.getRawValue();
    const { timezone } = dateTime;
    const event = this.current();
    const nested = {
      // Spread over what is stored, so details this form does not show are kept.
      venue: { ...event?.venue, ...venue, address: { ...event?.venue.address, ...venue.address } },
      features: { ...event?.features, ...features },
      dateTime: { timezone, start: fromLocalInput(dateTime.start, timezone), end: fromLocalInput(dateTime.end, timezone) },
      ticketTypes: ticketTypes.map(({ _id, sold, ...type }) => (_id ? { _id, ...type } : type))
    };
    const data = new FormData();
    for (const [key, value] of Object.entries({ ...text, status })) data.set(key, value);
    for (const [key, value] of Object.entries(nested)) data.set(key, JSON.stringify(value));
    const image = this.image();
    if (image) data.append('images', image.file);
    return data;
  }

  private releaseImage(): void {
    const image = this.image();
    if (image) URL.revokeObjectURL(image.url);
  }
}
