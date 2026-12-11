import { Component, OnInit, inject, signal, PLATFORM_ID } from '@angular/core';
import { CommonModule, DatePipe, isPlatformBrowser } from '@angular/common';
import { ActivatedRoute, RouterModule } from '@angular/router';
import { CertificateService } from '../../core/services/certificate.service';
import {
  CertificateDocument,
  toCertificateDocument
} from '../../core/utils/certificate-document';

@Component({
  selector: 'app-certificate-alternate',
  standalone: true,
  imports: [CommonModule, RouterModule, DatePipe],
  templateUrl: './certificate-alternate.component.html',
  styleUrls: ['./certificate-alternate.component.scss']
})
export class CertificateAlternateComponent implements OnInit {
  private route = inject(ActivatedRoute);
  private certService = inject(CertificateService);
  private platformId = inject(PLATFORM_ID);

  public doc = signal<CertificateDocument | null>(null);
  public isLoading = signal<boolean>(true);
  public loadError = signal<string>('');

  ngOnInit(): void {
    const id = this.route.snapshot.paramMap.get('id');
    if (id) {
      this.loadCertificate(parseInt(id, 10));
    } else {
      this.isLoading.set(false);
      this.loadError.set('Certificate not found.');
    }
  }

  loadCertificate(id: number): void {
    this.isLoading.set(true);
    this.loadError.set('');

    this.certService.getCertificate(id).subscribe({
      next: (res) => {
        this.isLoading.set(false);
        const doc = toCertificateDocument(res);
        if (!doc) {
          this.loadError.set('Certificate not found.');
          return;
        }
        if (doc.approval !== 'approved') {
          this.loadError.set('Card format is only available after Certification Manager approval.');
          return;
        }
        if (doc.status !== 'Pass') {
          this.loadError.set('Card format is only available for Passed candidates.');
          return;
        }
        this.doc.set(doc);
      },
      error: (err) => {
        this.isLoading.set(false);
        this.loadError.set(err.error?.message || 'Failed to load certificate.');
      }
    });
  }

  print(): void {
    if (isPlatformBrowser(this.platformId)) {
      window.print();
    }
  }
}
