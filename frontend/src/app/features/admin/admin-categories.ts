import { ChangeDetectionStrategy, Component, computed, inject, signal, viewChild } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { CategoriesApi } from '../../core/data';
import { Category } from '../../core/models';
import { Toasts } from '../../core/toasts';
import { Field, showServerErrors } from '../../shared/field';
import { Sheet } from '../../shared/sheet';

@Component({
  selector: 'app-admin-categories',
  imports: [Field, ReactiveFormsModule, Sheet],
  template: `
    <div class="toolbar"><span class="muted">Shown on the home page and in event filters.</span><button class="button small" type="button" (click)="edit()">New category</button></div>
    @if (list.status() === 'error') { <p class="notice error">Categories didn’t load. <button class="more" type="button" (click)="list.reload()">Try again</button></p> }
    <ul class="rows">
      @for (category of categories(); track category._id) {
        <li>
          <span><strong><span class="swatch" [style.background]="category.color"></span>{{ category.name }}</strong><br><span class="small muted">{{ category.description }}</span></span>
          <span class="actions">
            <button class="button small quiet" type="button" (click)="edit(category)">Edit</button>
            <button class="button small danger" type="button" (click)="remove(category)">Delete</button>
          </span>
        </li>
      }
    </ul>

    <app-sheet label="Category" [locked]="busy()">
      <h2 class="tile-title">{{ editing()?._id ? 'Edit category' : 'New category' }}</h2>
      <form class="form" [formGroup]="form" (ngSubmit)="save()" novalidate>
        <app-field label="Name" [control]="form.controls.name"><input formControlName="name" placeholder=" " maxlength="50"></app-field>
        <app-field label="Description (optional)" [control]="form.controls.description"><input formControlName="description" placeholder=" " maxlength="500"></app-field>
        <app-field label="Color" [control]="form.controls.color"><input type="color" formControlName="color"></app-field>
        <div class="sheet-actions"><button class="button" type="submit" [disabled]="busy()">Save category</button></div>
      </form>
    </app-sheet>
  `,
  styleUrl: './admin.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class AdminCategories {
  private readonly api = inject(CategoriesApi);
  private readonly toasts = inject(Toasts);
  private readonly sheet = viewChild.required(Sheet);
  protected readonly list = rxResource({ stream: () => this.api.all() });
  protected readonly categories = computed(() => (this.list.hasValue() ? this.list.value() : []));
  protected readonly editing = signal<Category | null>(null);
  protected readonly busy = signal(false);
  protected readonly form = inject(FormBuilder).nonNullable.group({
    name: ['', [Validators.required, Validators.minLength(2)]],
    description: '',
    color: '#0071e3'
  });

  protected edit(category?: Category): void {
    this.editing.set(category ?? null);
    this.form.reset({ name: category?.name, description: category?.description ?? '', color: category?.color ?? '#0071e3' });
    this.sheet().open();
  }

  protected save(): void {
    this.form.markAllAsTouched();
    if (this.form.invalid) return;
    this.busy.set(true);
    this.api.save({ _id: this.editing()?._id, ...this.form.getRawValue() }).subscribe({
      next: ({ name }) => {
        this.busy.set(false);
        this.sheet().finish();
        this.toasts.show(`${name} was saved`);
        this.list.reload();
      },
      error: (error: Error) => {
        this.busy.set(false);
        if (!showServerErrors(this.form, error)) this.form.controls.name.setErrors({ server: error.message });
      }
    });
  }

  protected remove(category: Category): void {
    this.api.remove(category._id).subscribe({
      next: () => {
        this.toasts.show(`${category.name} was deleted`);
        this.list.reload();
      },
      error: (error: Error) => this.toasts.show(error.message)
    });
  }
}
