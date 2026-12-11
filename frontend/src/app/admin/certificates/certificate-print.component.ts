import { Component, OnInit, inject, signal, PLATFORM_ID } from '@angular/core';
import { CommonModule, DatePipe, isPlatformBrowser } from '@angular/common';
import { ActivatedRoute, RouterModule } from '@angular/router';
import { CertificateService } from '../../core/services/certificate.service';
import { AuthService } from '../../core/services/auth.service';
import {
  CertificateDocument,
  buildVerifyUrl,
  makeVerifyQrDataUrl,
  toCertificateDocument
} from '../../core/utils/certificate-document';

@Component({
  selector: 'app-certificate-print',
  standalone: true,
  imports: [CommonModule, RouterModule, DatePipe],
  templateUrl: './certificate-print.component.html',
  styleUrls: ['./certificate-print.component.scss']
})
export class CertificatePrintComponent implements OnInit {
  private route = inject(ActivatedRoute);
  private certService = inject(CertificateService);
  private platformId = inject(PLATFORM_ID);
  public auth = inject(AuthService);

  public doc = signal<CertificateDocument | null>(null);
  public isLoading = signal<boolean>(true);
  public loadError = signal<string>('');
  public qrDataUrl = signal<string>('');
  public verifyUrl = signal<string>('');
  public today = new Date();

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
        if (doc.status === 'Withdrawn' || doc.status === 'Withheld') {
          this.loadError.set(`Certificate generation is not available for ${doc.status} records. Use Public Verification to check status.`);
          return;
        }
        if (doc.approval !== 'approved' && !this.auth.canApproveCertificates()) {
          this.loadError.set('This certificate is pending manager approval and cannot be printed yet.');
          return;
        }
        this.doc.set(doc);
        this.generateQr(doc.number);
      },
      error: (err) => {
        this.isLoading.set(false);
        this.loadError.set(err.error?.message || 'Failed to load certificate.');
      }
    });
  }

  private generateQr(certNumber: string): void {
    if (!certNumber) return;
    this.verifyUrl.set(buildVerifyUrl(certNumber));
    if (!isPlatformBrowser(this.platformId)) return;

    makeVerifyQrDataUrl(certNumber)
      .then(url => this.qrDataUrl.set(url))
      .catch(err => console.error('QR code generation failed:', err));
  }

  print(): void {
    if (isPlatformBrowser(this.platformId)) {
      window.print();
    }
  }
}
