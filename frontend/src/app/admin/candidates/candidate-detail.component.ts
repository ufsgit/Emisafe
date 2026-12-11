import { Component, inject, OnInit, signal, computed } from '@angular/core';
import { CommonModule, DatePipe } from '@angular/common';
import { ActivatedRoute, RouterModule } from '@angular/router';
import { EmployeeService, Employee, EmployeeDocument } from '../../core/services/employee.service';
import { AuthService } from '../../core/services/auth.service';
import { ToastService } from '../../core/services/toast.service';

interface CertificateGroup {
  company: string;
  title: string;
  items: any[];
}

@Component({
  selector: 'app-candidate-detail',
  standalone: true,
  imports: [CommonModule, RouterModule, DatePipe],
  templateUrl: './candidate-detail.component.html',
  styleUrls: ['./candidate-detail.component.scss']
})
export class CandidateDetailComponent implements OnInit {
  private route = inject(ActivatedRoute);
  private employeeService = inject(EmployeeService);
  private toast = inject(ToastService);
  public auth = inject(AuthService);

  public candidate = signal<Employee | null>(null);
  public certificates = signal<any[]>([]);
  public documents = signal<EmployeeDocument[]>([]);
  public isLoading = signal<boolean>(true);

  // Document delete state
  public showDocDeleteModal = signal<boolean>(false);
  public selectedDoc = signal<EmployeeDocument | null>(null);
  public isDeletingDoc = signal<boolean>(false);

  /** Certificates grouped by company, current company first (previous company stays visible). */
  public certGroups = computed<CertificateGroup[]>(() => {
    const emp = this.candidate();
    const currentCompany = (emp?.company || '').trim();
    const map = new Map<string, any[]>();

    for (const cert of this.certificates()) {
      const company = (cert.company_name || '').trim() || currentCompany;
      if (!map.has(company)) map.set(company, []);
      map.get(company)!.push(cert);
    }

    const groups: CertificateGroup[] = Array.from(map.entries()).map(([company, items]) => ({
      company,
      title: company ? `${company} — ${items.length} certificates` : `Certificates (${items.length})`,
      items
    }));

    groups.sort((a, b) => {
      if (a.company === currentCompany) return -1;
      if (b.company === currentCompany) return 1;
      return a.company.localeCompare(b.company);
    });

    return groups;
  });

  ngOnInit(): void {
    const id = this.route.snapshot.paramMap.get('id');
    if (id) {
      this.loadCandidate(parseInt(id, 10));
    }
  }

  loadCandidate(id: number): void {
    this.isLoading.set(true);
    this.employeeService.getEmployee(id).subscribe({
      next: (res) => {
        if (res.success && res.data) {
          this.candidate.set(res.data.employee);
          this.certificates.set(res.data.certificates || []);
        }
        this.loadDocuments(id);
      },
      error: () => {
        this.isLoading.set(false);
        this.toast.error('Failed to load candidate details.');
      }
    });
  }

  private loadDocuments(id: number): void {
    this.employeeService.getDocuments(id).subscribe({
      next: (docs) => {
        this.documents.set(docs);
        this.isLoading.set(false);
      },
      error: () => {
        this.documents.set([]);
        this.isLoading.set(false);
      }
    });
  }

  confirmDeleteDoc(doc: EmployeeDocument): void {
    if (!this.auth.canDeleteCandidates()) return;
    this.selectedDoc.set(doc);
    this.showDocDeleteModal.set(true);
  }

  closeDocDeleteModal(): void {
    if (this.isDeletingDoc()) return;
    this.showDocDeleteModal.set(false);
    this.selectedDoc.set(null);
  }

  executeDeleteDoc(): void {
    const emp = this.candidate();
    const doc = this.selectedDoc();
    if (!emp || !doc || this.isDeletingDoc()) return;

    this.isDeletingDoc.set(true);
    this.employeeService.deleteDocument(emp.id, doc.id).subscribe({
      next: () => {
        this.isDeletingDoc.set(false);
        this.showDocDeleteModal.set(false);
        this.selectedDoc.set(null);
        this.toast.success('Document deleted.');
        this.loadDocuments(emp.id);
      },
      error: (err) => {
        this.isDeletingDoc.set(false);
        this.toast.error(err.error?.message || 'Failed to delete document.');
      }
    });
  }

  /** Absolute URL for an uploaded file (paths are stored relative to the API origin). */
  docUrl(path: string): string {
    if (!path) return '';
    if (/^https?:\/\//i.test(path) || path.startsWith('/')) return path;
    return '/' + path;
  }

  docIcon(docType: string): string {
    switch ((docType || '').toLowerCase()) {
      case 'passport': return 'passport';
      case 'emirates id': return 'badge';
      case 'photo': return 'photo_camera';
      default: return 'description';
    }
  }
}
