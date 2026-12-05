import { ChangeDetectorRef, Component, OnInit, inject } from '@angular/core';
import { finalize, forkJoin } from 'rxjs';
import { InstitutionCreate, InstitutionalCampaignDraft, InstitutionalCampaign, InstitutionalDashboard, InstitutionalGroup, InstitutionalGroupRanking, InstitutionalImpact, InstitutionalInvite, InstitutionLink, InstitutionalRanking, InstitutionsService, University, UniversityRankingRow } from '../../services/institutions.service';
import { TranslocoService } from '@jsverse/transloco';
import { RetosService } from '../../services/retos.service';
import { OnboardingService } from '../../services/onboarding.service';
import { HttpErrorResponse } from '@angular/common/http';

@Component({ selector: 'app-institutions', standalone: false, templateUrl: './institutions.html', styleUrls: ['./institutions.css', './institutions-affiliation.css'] })
export class Institutions implements OnInit {
  private readonly cdr = inject(ChangeDetectorRef);
  links: InstitutionLink[] = [];
  selectedId: number | null = null;
  dashboard: InstitutionalDashboard | null = null;
  impact: InstitutionalImpact | null = null;
  ranking: InstitutionalRanking | null = null;
  groupRanking: InstitutionalGroupRanking | null = null;
  campaigns: InstitutionalCampaign[] = [];
  joinedCampaignIds = new Set<number>();
  groups: InstitutionalGroup[] = [];
  invitation: InstitutionalInvite | null = null;
  report: unknown = null;
  loading = false;
  adminLoading = false;
  saving = false;
  error = '';
  message = '';
  universities: University[] = [];
  universitiesLoading = false;
  universitiesError = '';
  universityId: number | null = null;
  universityRanking: import('../../services/institutions.service').UniversityRanking | null = null;
  universityRankings: UniversityRankingRow[] = [];
  universityRankingsLoading = false;
  universityRankingsError = false;
  personalEcoPoints: number | null = null;
  universityRankingUnavailable = false;
  personalPointsUnavailable = false;
  changingUniversity = false;
  requestUniversityMode = false;
  universityRequest = { nombre: '', pais: 'PE', sitioWeb: '' };
  draft: InstitutionCreate = { tipo: 'UNIVERSIDAD', nombre: '', pais: '', identificadorFiscal: '', correoContacto: '' };
  campaign: InstitutionalCampaignDraft = { nombre: '', objetivo: '', fechaInicio: '', fechaFin: '', metaCantidad: 1, unidadMedida: 'acciones' };
  group: Pick<InstitutionalGroup, 'tipo' | 'nombre'> = { tipo: 'EQUIPO', nombre: '' };
  constructor(private readonly api: InstitutionsService, private readonly retosApi: RetosService, private readonly onboardingApi: OnboardingService, private readonly i18n: TranslocoService) {}
  ngOnInit(): void { this.load(); this.loadUniversities(); this.loadUniversityRankings(); }
  get selected(): InstitutionLink | undefined { return this.links.find(x => x.id === this.selectedId); }
  get universityAffiliations(): InstitutionLink[] { return this.links.filter(link => link.tipo === 'UNIVERSIDAD' && link.estado !== 'INACTIVA'); }
  get currentUniversity(): InstitutionLink | undefined { return this.universityAffiliations[0]; }
  get administratorAffiliations(): InstitutionLink[] { return this.links.filter(link => link.estado !== 'INACTIVA' && link.rol === 'ADMIN_INSTITUCIONAL'); }
  get activeCampaigns(): InstitutionalCampaign[] { return this.campaigns.filter(item => item.publicada && item.estado === 'ACTIVA'); }
  get selectedUniversity(): University | undefined { return this.universities.find(university => university.id === this.universityId); }
  get isAdmin(): boolean { return this.selected?.estado !== 'INACTIVA' && this.selected?.rol === 'ADMIN_INSTITUCIONAL'; }
  get universityLoadErrorMessage(): string {
    return this.universitiesError === 'not-found'
      ? this.i18n.translate('institutions.catalogVersionError')
      : this.i18n.translate('institutions.catalogError');
  }
  loadUniversities(): void {
    this.universitiesLoading = true;
    this.universitiesError = '';
    this.api.universities().subscribe({
      next: rows => {
        this.universities = rows; this.universitiesLoading = false; this.cdr.markForCheck();
      },
      error: e => {
        this.universitiesLoading = false;
        this.universitiesError = e?.status === 404 ? 'not-found' : 'request-failed';
        this.cdr.markForCheck();
      },
    });
  }
  joinUniversity(): void {
    if (!this.universityId || this.saving) return;
    const changing = !!this.currentUniversity && this.currentUniversity.id !== this.universityId;
    if (changing && !window.confirm(this.i18n.translate('institutions.confirmChange'))) return;
    this.saving = true; this.error = ''; this.message = '';
    this.api.joinUniversity(this.universityId).pipe(finalize(() => { this.saving = false; this.cdr.markForCheck(); }))
      .subscribe({ next: () => { this.message = this.i18n.translate(changing ? 'institutions.universityChanged' : 'institutions.affiliated'); this.changingUniversity = false; this.universityId = null; this.load(); this.loadUniversityRankings(); }, error: e => { this.error = this.affiliationError(e); this.cdr.markForCheck(); } });
  }
  loadUniversityRankings(): void {
    this.universityRankingsLoading = true;
    this.universityRankingsError = false;
    this.api.universityRankings().pipe(finalize(() => { this.universityRankingsLoading = false; this.cdr.markForCheck(); }))
      .subscribe({
        next: rows => { this.universityRankings = rows; this.cdr.markForCheck(); },
        error: () => { this.universityRankings = []; this.universityRankingsError = true; this.cdr.markForCheck(); },
      });
  }
  private affiliationError(error: unknown): string {
    if (error instanceof HttpErrorResponse) {
      const body = error.error as { mensaje?: unknown; detail?: unknown } | string | null;
      if (body && typeof body === 'object' && typeof body.mensaje === 'string' && body.mensaje.trim()) return body.mensaje;
      if (error.status < 500 && body && typeof body === 'object' && typeof body.detail === 'string' && body.detail.trim()) return body.detail;
      if (error.status === 0) return this.i18n.translate('institutions.affiliationConnectionError');
      if (error.status === 401) return this.i18n.translate('institutions.affiliationSessionError');
      if (error.status === 403) return this.i18n.translate('institutions.affiliationForbidden');
      if (error.status === 404) return this.i18n.translate('institutions.affiliationUniversityMissing');
      if (error.status === 409) return this.i18n.translate('institutions.alreadyAffiliated');
      if (error.status >= 500) return this.i18n.translate('institutions.affiliationServerError');
    }
    return this.i18n.translate('institutions.affiliationError');
  }
  startChangingUniversity(): void { this.changingUniversity = true; this.universityId = null; }
  submitUniversityRequest(): void {
    const request = this.universityRequest;
    if (!request.nombre.trim() || !/^[a-z]{2}$/i.test(request.pais) || !/^https?:\/\//i.test(request.sitioWeb) || this.saving) return;
    this.saving = true; this.error = '';
    this.api.requestUniversity({ ...request, nombre: request.nombre.trim(), pais: request.pais.toUpperCase(), sitioWeb: request.sitioWeb.trim() }).pipe(finalize(() => { this.saving = false; this.cdr.markForCheck(); }))
      .subscribe({ next: () => { this.message = this.i18n.translate('institutions.requestPending'); this.requestUniversityMode = false; this.universityRequest = { nombre: '', pais: 'PE', sitioWeb: '' }; }, error: e => { this.error = e?.error?.mensaje ?? this.i18n.translate('institutions.requestError'); } });
  }
  load(): void {
    this.loading = true;
    this.error = '';
    this.api.mine().pipe(finalize(() => { this.loading = false; this.cdr.markForCheck(); })).subscribe({
      next: links => {
        this.links = links;
        if (!links.some(link => link.id === this.selectedId && link.estado !== 'INACTIVA')) {
          this.selectedId = links.find(link => link.estado !== 'INACTIVA' && link.rol === 'ADMIN_INSTITUCIONAL')?.id
            ?? links.find(link => link.estado !== 'INACTIVA')?.id ?? links[0]?.id ?? null;
        }
        this.resetAdminData();
        if (this.currentUniversity) this.loadUniversityDetails(this.currentUniversity.id);
        if (this.isAdmin) this.loadAdminData();
        this.cdr.markForCheck();
      },
      error: error => { this.error = error?.error?.mensaje ?? this.i18n.translate('institutions.loadError'); this.cdr.markForCheck(); },
    });
  }
  private loadUniversityDetails(id: number): void {
    this.universityRankingUnavailable = false;
    this.personalPointsUnavailable = false;
    this.api.universityRanking(id).subscribe({
      next: result => { if (this.currentUniversity?.id === id) { this.universityRanking = result; this.cdr.markForCheck(); } },
      error: () => { if (this.currentUniversity?.id === id) { this.universityRanking = null; this.universityRankingUnavailable = true; this.cdr.markForCheck(); } },
    });
    this.onboardingApi.getDashboard().subscribe({
      next: result => { this.personalEcoPoints = result?.ecoPuntos ?? null; this.cdr.markForCheck(); },
      error: () => { this.personalEcoPoints = null; this.personalPointsUnavailable = true; this.cdr.markForCheck(); },
    });
  }
  select(id: number): void { this.selectedId = id; this.resetAdminData(); if (this.isAdmin) this.loadAdminData(); }
  refreshAdminData(): void { this.loadAdminData(); }
  create(): void {
    if (this.saving) return;
    if (!this.draft.nombre.trim() || !/^[a-z]{2}$/i.test(this.draft.pais) || !/^[a-z0-9][a-z0-9.-]{4,29}$/i.test(this.draft.identificadorFiscal) || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(this.draft.correoContacto)) { this.error = this.i18n.translate('institutions.createValidation'); return; }
    this.saving = true; this.error = ''; this.message = '';
    this.api.create({ ...this.draft, nombre: this.draft.nombre.trim(), pais: this.draft.pais.toUpperCase(), identificadorFiscal: this.draft.identificadorFiscal.trim().toUpperCase(), correoContacto: this.draft.correoContacto.trim() }).pipe(finalize(() => { this.saving = false; this.cdr.markForCheck(); })).subscribe({
      next: created => { this.message = this.i18n.translate('institutions.created'); this.selectedId = created.id; this.load(); this.cdr.markForCheck(); },
      error: e => { this.error = e?.error?.mensaje ?? this.i18n.translate('institutions.createError'); this.cdr.markForCheck(); },
    });
  }
  private loadAdminData(): void {
    if (!this.selectedId || !this.isAdmin) return;
    const id = this.selectedId;
    this.adminLoading = true;
    this.error = '';
    forkJoin({ dashboard: this.api.dashboard(id), impact: this.api.impact(id), ranking: this.api.ranking(id), groupRanking: this.api.groupRanking(id), groups: this.api.groups(id) }).pipe(finalize(() => { this.adminLoading = false; this.cdr.markForCheck(); })).subscribe({
      next: data => { if (id !== this.selectedId) return; this.dashboard = data.dashboard; this.impact = data.impact; this.ranking = data.ranking; this.groupRanking = data.groupRanking; this.groups = data.groups; this.cdr.markForCheck(); },
      error: e => { if (id === this.selectedId) { this.error = e?.error?.mensaje ?? this.i18n.translate('institutions.loadError'); this.cdr.markForCheck(); } },
    });
  }
  private resetAdminData(): void { this.dashboard = null; this.impact = null; this.ranking = null; this.groupRanking = null; this.campaigns = []; this.groups = []; this.report = null; }
  createCampaign(): void {
    if (!this.selectedId || !this.isAdmin || this.saving) return;
    if (!this.campaign.nombre.trim() || !this.campaign.objetivo.trim() || !this.campaign.fechaInicio || !this.campaign.fechaFin || this.campaign.fechaFin < this.campaign.fechaInicio || !Number.isFinite(this.campaign.metaCantidad) || this.campaign.metaCantidad <= 0 || !this.campaign.unidadMedida.trim()) {
      this.error = this.i18n.translate('institutions.campaignValidation'); return;
    }
    this.saving = true; this.error = '';
    this.api.createCampaign(this.selectedId, { ...this.campaign, nombre: this.campaign.nombre.trim(), objetivo: this.campaign.objetivo.trim() })
      .pipe(finalize(() => { this.saving = false; this.cdr.markForCheck(); }))
      .subscribe({ next: () => { this.message = this.i18n.translate('institutions.campaignCreated'); this.loadAdminData(); this.loadCampaigns(this.selectedId!); }, error: e => { this.error = e?.error?.mensaje ?? this.i18n.translate('institutions.campaignError'); this.cdr.markForCheck(); } });
  }
  joinCampaign(campaign: InstitutionalCampaign): void {
    if (!this.selectedId || this.joinedCampaignIds.has(campaign.id)) return;
    this.saving = true; this.error = '';
    this.api.joinCampaign(campaign.id).pipe(finalize(() => { this.saving = false; this.cdr.markForCheck(); })).subscribe({
      next: () => { this.joinedCampaignIds = new Set([...this.joinedCampaignIds, campaign.id]); this.message = this.i18n.translate('institutions.campaignJoined'); this.loadCampaigns(this.selectedId!); this.cdr.markForCheck(); },
      error: e => { this.error = e?.error?.mensaje ?? this.i18n.translate('institutions.campaignJoinError'); this.cdr.markForCheck(); },
    });
  }
  private loadCampaigns(id: number): void {
    forkJoin({ campaigns: this.api.campaigns(id), active: this.retosApi.listActive(), completed: this.retosApi.listCompleted() }).subscribe({
      next: data => { if (id !== this.selectedId) return; this.campaigns = data.campaigns; this.joinedCampaignIds = new Set([...data.active, ...data.completed].map(item => item.retoId)); this.cdr.markForCheck(); },
      error: e => { if (id === this.selectedId) { this.error = e?.error?.mensaje ?? this.i18n.translate('institutions.loadError'); this.cdr.markForCheck(); } },
    });
  }
  loadReport(): void {
    if (!this.selectedId || !this.isAdmin) return;
    this.api.report(this.selectedId).subscribe({ next: value => { this.report = value; this.cdr.markForCheck(); }, error: e => { this.error = e?.error?.mensaje ?? this.i18n.translate('institutions.reportError'); this.cdr.markForCheck(); } });
  }
  downloadReport(): void {
    if (!this.selectedId || !this.isAdmin) return;
    this.api.downloadReport(this.selectedId).subscribe({
      next: response => {
        if (!response.body) { this.error = this.i18n.translate('institutions.reportError'); this.cdr.markForCheck(); return; }
        const disposition = response.headers.get('Content-Disposition') ?? '';
        const filename = disposition.match(/filename\*=UTF-8''([^;]+)|filename="?([^";]+)"?/i);
        const suggested = filename?.[1] ? decodeURIComponent(filename[1]) : filename?.[2];
        const safeName = suggested && /^[\w.-]+\.csv$/i.test(suggested) ? suggested : `reporte-institucional-${this.selectedId}.csv`;
        const url = URL.createObjectURL(response.body);
        const anchor = document.createElement('a'); anchor.href = url; anchor.download = safeName; anchor.click();
        window.setTimeout(() => URL.revokeObjectURL(url), 0);
        this.message = this.i18n.translate('institutions.reportDownloaded'); this.cdr.markForCheck();
      },
      error: e => { this.error = e?.error?.mensaje ?? this.i18n.translate('institutions.reportError'); this.cdr.markForCheck(); },
    });
  }
  createGroup(): void {
    if (!this.selectedId || !this.isAdmin || this.saving || !this.group.nombre.trim()) return;
    this.saving = true; this.error = '';
    this.api.createGroup(this.selectedId, { ...this.group, nombre: this.group.nombre.trim() })
      .pipe(finalize(() => { this.saving = false; this.cdr.markForCheck(); }))
      .subscribe({ next: () => { this.message = this.i18n.translate('institutions.groupCreated'); this.group = { tipo: 'EQUIPO', nombre: '' }; this.loadAdminData(); }, error: e => { this.error = e?.error?.mensaje ?? this.i18n.translate('institutions.groupError'); this.cdr.markForCheck(); } });
  }
  createInvite(): void {
    if (!this.selectedId || !this.isAdmin) return;
    this.api.createInvite(this.selectedId).subscribe({ next: invitation => { this.invitation = invitation; this.message = this.i18n.translate('institutions.inviteCreated'); this.cdr.markForCheck(); }, error: e => { this.error = e?.error?.mensaje ?? this.i18n.translate('institutions.inviteError'); this.cdr.markForCheck(); } });
  }
}
