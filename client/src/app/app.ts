import { Component, inject, signal } from '@angular/core';
import { Router, RouterLink, RouterOutlet } from '@angular/router';
import { errorMessage, InvoicesService } from './invoices.service';

@Component({
  imports: [RouterLink, RouterOutlet],
  selector: 'app-root',
  styleUrl: './app.css',
  templateUrl: './app.html',
})
export class App {
  private readonly api = inject(InvoicesService);
  private readonly router = inject(Router);

  protected readonly uploading = signal(false);
  protected readonly error = signal<string | null>(null);

  protected upload(input: HTMLInputElement) {
    const file = input.files?.[0];
    if (!file) return;

    this.uploading.set(true);
    this.error.set(null);
    this.api.upload(file).subscribe({
      next: ({ id }) => {
        this.uploading.set(false);
        void this.router.navigate(['/invoices', id]);
      },
      error: (error: unknown) => {
        this.uploading.set(false);
        this.error.set(errorMessage(error));
      },
    });
    input.value = ''; // Allows choosing the same file again.
  }
}
