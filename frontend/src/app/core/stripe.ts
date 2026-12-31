import { Injectable } from '@angular/core';

interface PaymentElement {
  mount(target: HTMLElement): void;
  destroy(): void;
}
interface StripeElements {
  create(type: 'payment'): PaymentElement;
}
interface StripeClient {
  elements(options: { clientSecret: string; appearance?: object }): StripeElements;
  confirmPayment(options: { elements: StripeElements; redirect: 'if_required' }): Promise<{
    error?: { message?: string };
    paymentIntent?: { id: string; status: string };
  }>;
}
declare global {
  interface Window {
    Stripe?: (publishableKey: string) => StripeClient;
  }
}

/** Card fields hosted by Stripe. Card numbers never reach this app. */
export class CardForm {
  private readonly elements: StripeElements;
  private readonly field: PaymentElement;

  constructor(private readonly stripe: StripeClient, clientSecret: string, target: HTMLElement) {
    this.elements = stripe.elements({
      clientSecret,
      appearance: { variables: { colorPrimary: '#0071e3', borderRadius: '12px', fontFamily: '-apple-system, sans-serif' } }
    });
    this.field = this.elements.create('payment');
    this.field.mount(target);
  }

  /** Returns the id of the completed payment. */
  async pay(): Promise<string> {
    const { error, paymentIntent } = await this.stripe.confirmPayment({ elements: this.elements, redirect: 'if_required' });
    if (error || paymentIntent?.status !== 'succeeded') throw new Error(error?.message ?? 'The payment did not go through. Try another card.');
    return paymentIntent.id;
  }

  destroy(): void {
    this.field.destroy();
  }
}

@Injectable({ providedIn: 'root' })
export class StripeLoader {
  private loading?: Promise<void>;

  async openCardForm(publishableKey: string, clientSecret: string, target: HTMLElement): Promise<CardForm> {
    this.loading ??= new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = 'https://js.stripe.com/v3/';
      script.onload = () => resolve();
      script.onerror = () => {
        this.loading = undefined;
        script.remove();
        reject(new Error('The payment form didn’t load. Check your connection and try again.'));
      };
      document.head.append(script);
    });
    await this.loading;
    return new CardForm(window.Stripe!(publishableKey), clientSecret, target);
  }
}
