import React, { useEffect, useMemo, useState } from 'react';
import {
  Plus,
  Search,
  Edit3,
  Trash2,
  AlertTriangle,
  CheckCircle2,
  X,
  ArrowRight,
  RotateCcw,
  ShieldAlert,
  FileSpreadsheet,
  Printer,
  CheckSquare,
  ChevronLeft,
  ChevronRight,
  Lock,
} from 'lucide-react';
import { KOLEKTIF_ALLOWED_SIM, ROLES, SIM_STATUS_OPTIONS } from '../data/mockData';
import {
  chunkArray,
  formatRupiah,
  formatTanggalPendek,
  getTodayISO,
  normalizeName,
  sumCostComponents,
} from '../utils/formatters';
import { exportWorkbookXlsx } from '../utils/exportExcel';

const PAGE_SIZE = 40; // 1 kertas / halaman = 40 peserta

export default function PesertaView({
  currentUser,
  vendors,
  peroranganList = [],
  simTarifs,
  participants,
  globalVendorId,
  systemSettings,
  initialFilters = {},
  onAddParticipant,
  onUpdateParticipant,
  onUpdateStatus,
  onBulkUpdateParticipants,
  onBulkDeleteParticipants,
  onDeleteParticipant,
  onAddQuickVendor,
  onAddPerorangan,
}) {
  const [search, setSearch] = useState('');
  const [tipeFilter, setTipeFilter] = useState('ALL'); // ALL | Harian | Kolektif
  const [statusSimFilter, setStatusSimFilter] = useState(initialFilters.statusSim || 'ALL');
  const [kartuFilter, setKartuFilter] = useState(initialFilters.statusKartu || 'ALL');
  const [bayarFilter, setBayarFilter] = useState('ALL');
  const [jenisFilter, setJenisFilter] = useState('ALL');
  const [anakVendorFilter, setAnakVendorFilter] = useState('ALL');
  const [tglDari, setTglDari] = useState('');
  const [tglSampai, setTglSampai] = useState('');
  const [sortBy, setSortBy] = useState('newest');
  const [currentPage, setCurrentPage] = useState(1);

  const [selectedIds, setSelectedIds] = useState([]);
  const [modalOpen, setModalOpen] = useState(Boolean(initialFilters.openAdd));
  const [editingId, setEditingId] = useState(null);
  const [printMode, setPrintMode] = useState(null); // null | 'kedalam' | 'internal' | 'vendor'
  const [exportScope, setExportScope] = useState('ALL'); // 'ALL' | 'PER_VENDOR'
  const [quickVendorOpen, setQuickVendorOpen] = useState(false);
  const [quickVendorForm, setQuickVendorForm] = useState({
    kode: '',
    nama: '',
    pic: '',
    telepon: '',
    tipeLayanan: 'Kolektif',
  });
  const [inlineOrgOpen, setInlineOrgOpen] = useState(false);
  const [inlineOrgName, setInlineOrgName] = useState('');
  const [inlineOrgPhone, setInlineOrgPhone] = useState('');

  const canModify =
    currentUser.role === ROLES.SUPER_ADMIN ||
    currentUser.role === ROLES.ADMIN_INPUT ||
    currentUser.role === ROLES.OPERATOR;
  const canDelete = currentUser.role === ROLES.SUPER_ADMIN || currentUser.role === ROLES.ADMIN_INPUT;
  const isVendorLocked = currentUser.role === ROLES.VENDOR;

  const uniqueJenisSims = useMemo(
    () => Array.from(new Set(simTarifs.map((t) => t.jenisSim))),
    [simTarifs]
  );

  const getTarifObj = (jenisSim, tipeProses) => {
    return (
      simTarifs.find((t) => t.jenisSim === jenisSim && t.tipeProses === tipeProses) ||
      simTarifs.find((t) => t.jenisSim === jenisSim) ||
      simTarifs[0]
    );
  };

  const defaultVendor = useMemo(() => {
    if (isVendorLocked && currentUser.vendorId) {
      return vendors.find((v) => v.id === currentUser.vendorId) || vendors[0];
    }
    if (globalVendorId !== 'ALL') {
      return vendors.find((v) => v.id === globalVendorId) || vendors[0];
    }
    return vendors[0];
  }, [vendors, isVendorLocked, currentUser.vendorId, globalVendorId]);

  const initialTipe = defaultVendor?.tipeLayanan === 'Harian' ? 'Harian' : 'Kolektif';
  const initSim = initialTipe === 'Kolektif' ? 'SIM C' : 'SIM C';
  const initTarif = getTarifObj(initSim, initialTipe);

  const [form, setForm] = useState({
    nama: '',
    telepon: '',
    tanggalLahir: '',
    noList: '',
    vendorId: defaultVendor?.id || 'AG',
    peroranganId: '',
    tipeProses: initialTipe,
    jenisSim: initTarif?.jenisSim || 'SIM C',
    tarif: initTarif?.tarifDasar || 650000,
    costs: initTarif?.costs ? { ...initTarif.costs } : {},
    tanggalDaftar: getTodayISO(),
    statusSim: 'dalam_proses',
    statusKartu: 'Belum Dicetak',
    statusBayar: 'Belum Bayar',
    jumlahBayar: 0,
    catatan: '',
  });

  // Reset page to 1 when filters change
  useEffect(() => {
    setCurrentPage(1);
  }, [
    globalVendorId,
    tipeFilter,
    statusSimFilter,
    kartuFilter,
    bayarFilter,
    jenisFilter,
    anakVendorFilter,
    tglDari,
    tglSampai,
    search,
    sortBy,
  ]);

  const selectedModalVendor = useMemo(
    () => vendors.find((v) => v.id === form.vendorId),
    [vendors, form.vendorId]
  );

  // Enforce vendor service type ("ada vendor yang harian atau kolektif ga dua duanya")
  const vendorTipeLock = useMemo(() => {
    const tl = selectedModalVendor?.tipeLayanan;
    if (tl === 'Harian' || tl === 'Kolektif') return tl;
    return null;
  }, [selectedModalVendor]);

  // Enforce "kolektif hanya SIM A dan SIM C"
  const allowedModalSims = useMemo(() => {
    if (form.tipeProses === 'Kolektif') {
      return uniqueJenisSims.filter((j) => KOLEKTIF_ALLOWED_SIM.includes(j));
    }
    return uniqueJenisSims;
  }, [form.tipeProses, uniqueJenisSims]);

  const modalVendorAnakList = useMemo(
    () => peroranganList.filter((o) => o.vendorId === form.vendorId),
    [peroranganList, form.vendorId]
  );

  const scopedAnakVendorFilterList = useMemo(() => {
    return peroranganList.filter((o) => globalVendorId === 'ALL' || o.vendorId === globalVendorId);
  }, [peroranganList, globalVendorId]);

  const scopedByGlobal = useMemo(() => {
    return participants.filter((p) => globalVendorId === 'ALL' || p.vendorId === globalVendorId);
  }, [participants, globalVendorId]);

  const statusCounts = useMemo(() => {
    return {
      ALL: scopedByGlobal.length,
      dalam_proses: scopedByGlobal.filter((p) => p.statusSim === 'dalam_proses').length,
      sudah_diambil: scopedByGlobal.filter((p) => p.statusSim === 'sudah_diambil').length,
      sudah_diterima: scopedByGlobal.filter((p) => p.statusSim === 'sudah_diterima').length,
      harian: scopedByGlobal.filter((p) => p.tipeProses === 'Harian').length,
      kolektif: scopedByGlobal.filter((p) => p.tipeProses === 'Kolektif').length,
    };
  }, [scopedByGlobal]);

  // Accurate search ("pencarian harus sesuai")
  const filteredList = useMemo(() => {
    const q = search.trim().toLowerCase();
    return scopedByGlobal
      .filter((p) => {
        if (tipeFilter !== 'ALL' && p.tipeProses !== tipeFilter) return false;
        if (statusSimFilter !== 'ALL' && p.statusSim !== statusSimFilter) return false;
        if (kartuFilter !== 'ALL' && p.statusKartu !== kartuFilter) return false;
        if (bayarFilter !== 'ALL' && p.statusBayar !== bayarFilter) return false;
        if (jenisFilter !== 'ALL' && p.jenisSim !== jenisFilter) return false;
        if (anakVendorFilter === 'DIRECT' && p.peroranganId) return false;
        if (
          anakVendorFilter !== 'ALL' &&
          anakVendorFilter !== 'DIRECT' &&
          p.peroranganId !== anakVendorFilter
        ) {
          return false;
        }
        if (tglDari && p.tanggalDaftar < tglDari) return false;
        if (tglSampai && p.tanggalDaftar > tglSampai) return false;
        if (q) {
          const v = vendors.find((ven) => ven.id === p.vendorId);
          const org = peroranganList.find((o) => o.id === p.peroranganId);
          const searchableFields = [
            p.noReg,
            p.noList,
            p.nama,
            p.tanggalLahir,
            p.telepon,
            p.jenisSim,
            p.tipeProses,
            v?.kode,
            v?.nama,
            org?.nama,
          ]
            .map((val) => String(val ?? '').toLowerCase())
            .join(' | ');
          // Support multi-word AND matching so searching "budi sim a" matches both terms accurately
          const tokens = q.split(/\s+/).filter(Boolean);
          if (!tokens.every((tok) => searchableFields.includes(tok))) return false;
        }
        return true;
      })
      .sort((a, b) => {
        if (sortBy === 'nolist') {
          return String(a.noList || '').localeCompare(String(b.noList || ''), 'id', { numeric: true });
        }
        return a.tanggalDaftar < b.tanggalDaftar ? 1 : a.tanggalDaftar > b.tanggalDaftar ? -1 : 0;
      });
  }, [
    scopedByGlobal,
    tipeFilter,
    statusSimFilter,
    kartuFilter,
    bayarFilter,
    jenisFilter,
    anakVendorFilter,
    tglDari,
    tglSampai,
    search,
    sortBy,
    vendors,
    peroranganList,
  ]);

  const totalPages = Math.max(1, Math.ceil(filteredList.length / PAGE_SIZE));
  const safePage = Math.min(currentPage, totalPages);
  const paginatedList = useMemo(() => {
    const start = (safePage - 1) * PAGE_SIZE;
    return filteredList.slice(start, start + PAGE_SIZE);
  }, [filteredList, safePage]);

  const printPages = useMemo(() => chunkArray(filteredList, PAGE_SIZE), [filteredList]);

  const totalTarifFiltered = useMemo(
    () => filteredList.reduce((s, p) => s + (Number(p.tarif) || 0), 0),
    [filteredList]
  );

  // Real-time Anti-Duplicate Guard: hanya blokir jika Nama + Golongan SIM + Tanggal Lahir SAMA
  const duplicateCheck = useMemo(() => {
    const norm = normalizeName(form.nama);
    if (!norm) return { isBlocked: false, sameNameDiffDob: null, sameNameDiffSim: [] };

    const normDob = String(form.tanggalLahir || '').trim();
    const sameNameAndSim = participants.filter(
      (p) => p.id !== editingId && normalizeName(p.nama) === norm && p.jenisSim === form.jenisSim
    );

    const exactDuplicate = sameNameAndSim.find(
      (p) => String(p.tanggalLahir || '').trim() === normDob
    );
    const sameNameDiffDob = !exactDuplicate && sameNameAndSim.length > 0 ? sameNameAndSim[0] : null;
    const sameNameDiffSim = participants.filter(
      (p) => p.id !== editingId && normalizeName(p.nama) === norm && p.jenisSim !== form.jenisSim
    );
    return { isBlocked: Boolean(exactDuplicate), exactDuplicate, sameNameDiffDob, sameNameDiffSim };
  }, [form.nama, form.jenisSim, form.tanggalLahir, participants, editingId]);

  const applyVendorSelection = (vendorId, prevForm) => {
    const ven = vendors.find((v) => v.id === vendorId);
    const forcedTipe =
      ven?.tipeLayanan === 'Harian' || ven?.tipeLayanan === 'Kolektif'
        ? ven.tipeLayanan
        : prevForm.tipeProses || 'Kolektif';

    let nextSim = prevForm.jenisSim;
    if (forcedTipe === 'Kolektif' && !KOLEKTIF_ALLOWED_SIM.includes(nextSim)) {
      nextSim = 'SIM C';
    }
    const tObj = getTarifObj(nextSim, forcedTipe);
    const stillValidOrg = peroranganList.some(
      (o) => o.id === prevForm.peroranganId && o.vendorId === vendorId
    );
    return {
      ...prevForm,
      vendorId,
      peroranganId: stillValidOrg ? prevForm.peroranganId : '',
      tipeProses: forcedTipe,
      jenisSim: tObj?.jenisSim || nextSim,
      tarif: tObj?.tarifDasar ?? prevForm.tarif,
      costs: tObj?.costs ? { ...tObj.costs } : prevForm.costs,
    };
  };

  const openAddModal = () => {
    const v = defaultVendor || vendors[0];
    const tipe = v?.tipeLayanan === 'Harian' ? 'Harian' : 'Kolektif';
    const sim = 'SIM C';
    const tObj = getTarifObj(sim, tipe);
    setEditingId(null);
    setInlineOrgOpen(false);
    setQuickVendorOpen(false);
    setForm({
      nama: '',
      telepon: '',
      tanggalLahir: '',
      noList: '', // Diketik manual oleh admin
      vendorId: v?.id || 'AG',
      peroranganId:
        anakVendorFilter !== 'ALL' && anakVendorFilter !== 'DIRECT' ? anakVendorFilter : '',
      tipeProses: tipe,
      jenisSim: tObj?.jenisSim || sim,
      tarif: tObj?.tarifDasar || 650000,
      costs: tObj?.costs ? { ...tObj.costs } : {},
      tanggalDaftar: getTodayISO(),
      statusSim: 'dalam_proses',
      statusKartu: 'Belum Dicetak',
      statusBayar: 'Belum Bayar',
      jumlahBayar: 0,
      cicilanTambah: '',
      catatan: '',
    });
    setModalOpen(true);
  };

  const openEditModal = (p) => {
    setEditingId(p.id);
    setInlineOrgOpen(false);
    setQuickVendorOpen(false);
    setForm({
      nama: p.nama,
      telepon: p.telepon || '',
      tanggalLahir: p.tanggalLahir || '',
      noList: String(p.noList ?? ''),
      vendorId: p.vendorId,
      peroranganId: p.peroranganId || '',
      tipeProses: p.tipeProses || 'Kolektif',
      jenisSim: p.jenisSim,
      tarif: p.tarif,
      costs: p.costs ? { ...p.costs } : {},
      tanggalDaftar: p.tanggalDaftar,
      statusSim: p.statusSim,
      statusKartu: p.statusKartu || 'Belum Dicetak',
      statusBayar: p.statusBayar || 'Belum Bayar',
      jumlahBayar: p.jumlahBayar || 0,
      cicilanTambah: '',
      catatan: p.catatan || '',
    });
    setModalOpen(true);
  };

  const handleJenisOrTipeChange = (nextJenis, nextTipe) => {
    let validJenis = nextJenis;
    if (nextTipe === 'Kolektif' && !KOLEKTIF_ALLOWED_SIM.includes(validJenis)) {
      validJenis = 'SIM C';
    }
    const tObj = getTarifObj(validJenis, nextTipe);
    setForm((prev) => ({
      ...prev,
      jenisSim: validJenis,
      tipeProses: nextTipe,
      tarif: tObj ? tObj.tarifDasar : prev.tarif,
      costs: tObj?.costs ? { ...tObj.costs } : prev.costs,
    }));
  };

  const handleQuickCreateOrg = () => {
    if (!inlineOrgName.trim() || !onAddPerorangan) return;
    const created = onAddPerorangan({
      vendorId: form.vendorId,
      nama: inlineOrgName.trim(),
      telepon: inlineOrgPhone.trim() || '-',
      wilayah: '-',
      catatan: '',
    });
    if (created?.id) {
      setForm((prev) => ({ ...prev, peroranganId: created.id }));
    }
    setInlineOrgName('');
    setInlineOrgPhone('');
    setInlineOrgOpen(false);
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!form.nama.trim() || duplicateCheck.isBlocked) return;
    const tarifNum = Number(form.tarif) || 0;
    const existing = editingId ? participants.find((p) => p.id === editingId) : null;
    const { cicilanTambah: _ignored, ...restForm } = form;
    const payload = {
      ...restForm,
      noList: String(form.noList || '').trim(),
      nama: form.nama.trim().replace(/\s+/g, ' '),
      telepon: existing ? existing.telepon || '-' : '-',
      tarif: tarifNum,
      // Saat tambah peserta baru, boleh langsung pilih Lunas (otomatis tercatat di Pembayaran)
      statusBayar: existing
        ? existing.statusBayar || 'Belum Bayar'
        : form.statusBayar === 'Lunas'
        ? 'Lunas'
        : 'Belum Bayar',
      jumlahBayar: existing
        ? Math.max(0, Number(existing.jumlahBayar) || 0)
        : form.statusBayar === 'Lunas'
        ? tarifNum
        : 0,
    };
    if (editingId) {
      onUpdateParticipant(editingId, payload);
    } else {
      onAddParticipant(payload);
    }
    setModalOpen(false);
  };

  const toggleSelect = (id) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const toggleSelectPage = () => {
    const pageIds = paginatedList.map((p) => p.id);
    const allSelected = pageIds.length > 0 && pageIds.every((id) => selectedIds.includes(id));
    if (allSelected) {
      setSelectedIds((prev) => prev.filter((id) => !pageIds.includes(id)));
    } else {
      setSelectedIds((prev) => Array.from(new Set([...prev, ...pageIds])));
    }
  };

  const printVendorGroups = useMemo(() => {
    if (exportScope !== 'PER_VENDOR') {
      return [
        {
          key: 'ALL',
          title: 'Keseluruhan Vendor',
          pages: printPages,
          totalCount: filteredList.length,
        },
      ];
    }
    const grouped = new Map();
    for (const p of filteredList) {
      const key = p.vendorId || 'TANPA_VENDOR';
      if (!grouped.has(key)) grouped.set(key, []);
      grouped.get(key).push(p);
    }
    return Array.from(grouped.entries()).map(([vendorId, list]) => {
      const v = vendors.find((ven) => ven.id === vendorId);
      return {
        key: vendorId,
        title: v ? `${v.kode} — ${v.nama}` : vendorId,
        pages: chunkArray(list, PAGE_SIZE),
        totalCount: list.length,
      };
    });
  }, [exportScope, filteredList, printPages, vendors]);

  const handleExportExcel = () => {
    const cTitle = (v) => ({ v, s: 1 });
    const cSub = (v) => ({ v, s: 2 });
    const cHead = (v) => ({ v, s: 3 });
    const cTxt = (v) => ({ v, s: 4 });
    const cRp = (v) => ({ v: Number(v) || 0, s: 5, t: 'n' });
    const cTotL = (v) => ({ v, s: 7 });
    const cTotRp = (v) => ({ v: Number(v) || 0, s: 8, t: 'n' });

    const buildSheetRows = (list, headingLabel) => [
      [cTitle(`DATA PESERTA SIM — ${headingLabel}`)],
      [
        cSub(
          `Filter: ${tipeFilter === 'ALL' ? 'Harian & Kolektif' : tipeFilter} | Total: ${
            list.length
          } peserta | Tanggal Ekspor: ${formatTanggalPendek(getTodayISO())}`
        ),
      ],
      [],
      [
        cHead('No'),
        cHead('No. Reg'),
        cHead('No. List'),
        cHead('Tanggal Daftar'),
        cHead('Nama Peserta'),
        cHead('Tanggal Lahir'),
        cHead('Vendor'),
        cHead('Subvendor'),
        cHead('Program (Harian/Kolektif)'),
        cHead('Golongan SIM'),
        cHead('Tarif (Rp)'),
        cHead('Biaya Proses (Rp)'),
        cHead('Status SIM'),
        cHead('Status Kartu'),
        cHead('Status Bayar'),
      ],
      ...list.map((p, idx) => {
        const v = vendors.find((ven) => ven.id === p.vendorId);
        const org = peroranganList.find((o) => o.id === p.peroranganId);
        const st = SIM_STATUS_OPTIONS.find((s) => s.value === p.statusSim)?.label || p.statusSim;
        return [
          cTxt(idx + 1),
          cTxt(p.noReg),
          cTxt(p.noList || '-'),
          cTxt(p.tanggalDaftar),
          cTxt(p.nama),
          cTxt(p.tanggalLahir || '-'),
          cTxt(v ? `${v.kode} — ${v.nama}` : p.vendorId),
          cTxt(org ? org.nama : 'Langsung via Vendor'),
          cTxt(p.tipeProses === 'Kolektif' ? 'Kolektif (Weekend)' : 'Harian (Weekday)'),
          cTxt(p.jenisSim),
          cRp(p.tarif),
          cRp(sumCostComponents(p.costs)),
          cTxt(st),
          cTxt(p.statusKartu || '-'),
          cTxt(p.statusBayar || '-'),
        ];
      }),
      [
        cTotL('TOTAL'),
        cTotL(''),
        cTotL(''),
        cTotL(''),
        cTotL(`${list.length} Peserta`),
        cTotL(''),
        cTotL(''),
        cTotL(''),
        cTotL(''),
        cTotL(''),
        cTotRp(list.reduce((s, p) => s + (Number(p.tarif) || 0), 0)),
        cTotRp(list.reduce((s, p) => s + sumCostComponents(p.costs), 0)),
        cTotL(''),
        cTotL(''),
        cTotL(''),
      ],
    ];

    const colWidths = [6, 12, 12, 14, 24, 14, 22, 22, 20, 14, 16, 16, 16, 16, 14];

    if (exportScope === 'PER_VENDOR') {
      const grouped = new Map();
      for (const p of filteredList) {
        const key = p.vendorId || 'LAINNYA';
        if (!grouped.has(key)) grouped.set(key, []);
        grouped.get(key).push(p);
      }
      const sheets = Array.from(grouped.entries()).map(([vendorId, list]) => {
        const v = vendors.find((ven) => ven.id === vendorId);
        const rawName = v ? `${v.kode} - ${v.nama}` : vendorId;
        return {
          name: rawName.replace(/[\\/?*[\]:]/g, '').slice(0, 31) || vendorId,
          rows: buildSheetRows(list, rawName),
          colWidths,
        };
      });
      exportWorkbookXlsx(`data-peserta-per-vendor-${getTodayISO()}.xlsx`, sheets);
      return;
    }

    exportWorkbookXlsx(`data-peserta-${globalVendorId.toLowerCase()}-${getTodayISO()}.xlsx`, [
      {
        name: 'Data Peserta SIM',
        rows: buildSheetRows(filteredList, systemSettings?.namaPerusahaan || 'Gudang 70'),
        colWidths,
      },
    ]);
  };

  const handleCreateQuickVendor = (e) => {
    e.preventDefault();
    const kode = quickVendorForm.kode.trim().toUpperCase();
    if (!kode || !quickVendorForm.nama.trim()) return;
    onAddQuickVendor({
      id: kode,
      kode,
      nama: quickVendorForm.nama.trim(),
      pic: quickVendorForm.pic.trim() || '-',
      telepon: quickVendorForm.telepon.trim() || '-',
      kota: '-',
      tipeLayanan: quickVendorForm.tipeLayanan,
      status: 'aktif',
    });
    setForm((prev) => ({
      ...prev,
      vendorId: kode,
      tipeProses:
        quickVendorForm.tipeLayanan === 'Harian' ? 'Harian' : 'Kolektif',
      jenisSim:
        quickVendorForm.tipeLayanan === 'Kolektif' && !KOLEKTIF_ALLOWED_SIM.includes(prev.jenisSim)
          ? 'SIM C'
          : prev.jenisSim,
    }));
    setQuickVendorForm({
      kode: '',
      nama: '',
      pic: '',
      telepon: '',
      tipeLayanan: 'Kolektif',
    });
    setQuickVendorOpen(false);
  };

  const getNextStatusAction = (currentStatus) => {
    if (currentStatus === 'dalam_proses') return { next: 'sudah_diambil', label: 'Tandai Diambil' };
    if (currentStatus === 'sudah_diambil') return { next: 'sudah_diterima', label: 'Tandai Diterima' };
    return null;
  };

  const dupVendor = duplicateCheck.exactDuplicate
    ? vendors.find((v) => v.id === duplicateCheck.exactDuplicate.vendorId)
    : null;
  const dupAnak = duplicateCheck.exactDuplicate
    ? peroranganList.find((o) => o.id === duplicateCheck.exactDuplicate.peroranganId)
    : null;
  const dupStatus = duplicateCheck.exactDuplicate
    ? SIM_STATUS_OPTIONS.find((s) => s.value === duplicateCheck.exactDuplicate.statusSim)?.label
    : '';

  return (
    <div className="space-y-4">
      {/* Status SIM Filter Pills */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {[
          { id: 'ALL', label: 'Semua Peserta', count: statusCounts.ALL, tone: 'border-slate-200 bg-white text-slate-900' },
          { id: 'dalam_proses', label: 'Dalam Proses', count: statusCounts.dalam_proses, tone: 'border-amber-200 bg-amber-50/70 text-amber-800' },
          { id: 'sudah_diambil', label: 'Sudah Diambil', count: statusCounts.sudah_diambil, tone: 'border-sky-200 bg-sky-50/70 text-sky-800' },
          { id: 'sudah_diterima', label: 'Sudah Diterima', count: statusCounts.sudah_diterima, tone: 'border-emerald-200 bg-emerald-50/70 text-emerald-800' },
        ].map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setStatusSimFilter(tab.id)}
            className={`rounded-2xl border p-3.5 text-left transition-all ${tab.tone} ${
              statusSimFilter === tab.id ? 'ring-2 ring-brand-600 border-brand-600' : 'hover:opacity-90'
            }`}
          >
            <div className="text-xs font-semibold opacity-80">{tab.label}</div>
            <div className="text-2xl font-extrabold tabular-nums mt-0.5">{tab.count}</div>
          </button>
        ))}
      </div>

      {/* Program Tabs: Harian (Weekday) vs Kolektif (Weekend) */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="inline-flex rounded-xl bg-white border border-slate-200 p-1 gap-1">
          {[
            { id: 'ALL', label: `Semua Program (${statusCounts.ALL})` },
            { id: 'Harian', label: `Harian / Weekday (${statusCounts.harian})` },
            { id: 'Kolektif', label: `Kolektif / Weekend (${statusCounts.kolektif})` },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTipeFilter(t.id)}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                tipeFilter === t.id ? 'bg-brand-600 text-white' : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
        <div className="text-xs text-slate-500">
          Kolektif (Weekend) khusus golongan <strong>SIM A &amp; SIM C</strong> · 1 kertas = <strong>40 peserta</strong>
        </div>
      </div>

      {/* Top Export / Print / Add Bar */}
      <div className="rounded-2xl bg-white border border-slate-200 p-4 space-y-3">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari nama, no. list, no. reg, tgl lahir, subvendor, SIM..."
              className="w-full rounded-xl border border-slate-200 pl-10 pr-3.5 py-2 text-sm focus:border-brand-600 focus:outline-none"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Mode Ekspor dan Cetak"
              value={exportScope}
              onChange={(e) => setExportScope(e.target.value)}
              className="min-h-[38px] rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-bold text-slate-800"
            >
              <option value="ALL">Cetak/Excel: Keseluruhan</option>
              <option value="PER_VENDOR">Cetak/Excel: Per Vendor (Beda Tabel/Sheet)</option>
            </select>
            <button
              type="button"
              onClick={handleExportExcel}
              className="min-h-[38px] px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-1.5"
            >
              <FileSpreadsheet className="w-3.5 h-3.5" /> Ekspor Excel (.xlsx)
            </button>
            <button
              type="button"
              onClick={() => setPrintMode('kedalam')}
              className="min-h-[38px] px-3 py-1.5 rounded-xl border border-slate-200 hover:bg-slate-50 text-xs font-bold text-slate-700 flex items-center gap-1.5"
            >
              <Printer className="w-3.5 h-3.5" /> PDF Kedalam (40/Hal)
            </button>
            {!isVendorLocked && (
              <button
                type="button"
                onClick={() => setPrintMode('internal')}
                className="min-h-[38px] px-3 py-1.5 rounded-xl border border-slate-200 hover:bg-slate-50 text-xs font-bold text-slate-700 flex items-center gap-1.5"
              >
                <Printer className="w-3.5 h-3.5" /> PDF Internal (40/Hal)
              </button>
            )}
            <button
              type="button"
              onClick={() => setPrintMode('vendor')}
              className="min-h-[38px] px-3 py-1.5 rounded-xl border border-slate-200 hover:bg-slate-50 text-xs font-bold text-slate-700 flex items-center gap-1.5"
            >
              <Printer className="w-3.5 h-3.5" /> PDF Vendor (40/Hal)
            </button>
            {canModify && (
              <button
                type="button"
                onClick={openAddModal}
                className="min-h-[38px] px-4 py-1.5 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-xs sm:text-sm font-bold flex items-center gap-1.5"
              >
                <Plus className="w-4 h-4" /> Tambah Data Peserta
              </button>
            )}
          </div>
        </div>

        {/* Detailed Filters */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-7 gap-2 pt-2 border-t border-slate-100">
          <select
            value={anakVendorFilter}
            onChange={(e) => setAnakVendorFilter(e.target.value)}
            className="rounded-xl border border-slate-200 px-2.5 py-2 text-xs bg-white"
          >
            <option value="ALL">Semua Subvendor</option>
            <option value="DIRECT">Langsung via Vendor</option>
            {scopedAnakVendorFilterList.map((o) => (
              <option key={o.id} value={o.id}>
                {o.nama} ({o.vendorId})
              </option>
            ))}
          </select>
          <select
            value={jenisFilter}
            onChange={(e) => setJenisFilter(e.target.value)}
            className="rounded-xl border border-slate-200 px-2.5 py-2 text-xs bg-white"
          >
            <option value="ALL">Semua Golongan SIM</option>
            {uniqueJenisSims.map((j) => (
              <option key={j} value={j}>
                {j}
              </option>
            ))}
          </select>
          <select
            value={kartuFilter}
            onChange={(e) => setKartuFilter(e.target.value)}
            className="rounded-xl border border-slate-200 px-2.5 py-2 text-xs bg-white"
          >
            <option value="ALL">Semua Kartu</option>
            <option value="Belum Dicetak">Belum Dicetak</option>
            <option value="Sudah Dicetak">Sudah Dicetak</option>
          </select>
          <select
            value={bayarFilter}
            onChange={(e) => setBayarFilter(e.target.value)}
            className="rounded-xl border border-slate-200 px-2.5 py-2 text-xs bg-white"
          >
            <option value="ALL">Semua Bayar</option>
            <option value="Belum Bayar">Belum Bayar</option>
            <option value="DP">DP</option>
            <option value="Lunas">Lunas</option>
          </select>
          <input
            type="date"
            value={tglDari}
            onChange={(e) => setTglDari(e.target.value)}
            className="rounded-xl border border-slate-200 px-2.5 py-2 text-xs"
          />
          <input
            type="date"
            value={tglSampai}
            onChange={(e) => setTglSampai(e.target.value)}
            className="rounded-xl border border-slate-200 px-2.5 py-2 text-xs"
          />
          <div className="flex gap-1.5">
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
              className="flex-1 rounded-xl border border-slate-200 px-2.5 py-2 text-xs bg-white"
            >
              <option value="newest">Terbaru</option>
              <option value="nolist">No. List</option>
            </select>
            <button
              type="button"
              onClick={() => {
                setSearch('');
                setTipeFilter('ALL');
                setStatusSimFilter('ALL');
                setKartuFilter('ALL');
                setBayarFilter('ALL');
                setJenisFilter('ALL');
                setAnakVendorFilter('ALL');
                setTglDari('');
                setTglSampai('');
              }}
              title="Reset filter"
              className="px-2.5 rounded-xl border border-slate-200 hover:bg-slate-100 text-slate-600"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Summary Strip & Bulk Action Toolbar */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pt-2 border-t border-slate-100 text-xs text-slate-500">
          <span>
            <strong className="text-slate-900">{filteredList.length} peserta</strong> (Halaman {safePage}/
            {totalPages}, maks {PAGE_SIZE}/kertas) · total tarif{' '}
            <strong className="text-slate-900 tabular-nums">{formatRupiah(totalTarifFiltered)}</strong>
          </span>

          {canModify && selectedIds.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="font-bold text-brand-700 flex items-center gap-1 mr-1">
                <CheckSquare className="w-3.5 h-3.5" /> {selectedIds.length} terpilih:
              </span>
              <button
                type="button"
                onClick={() => {
                  onBulkUpdateParticipants(selectedIds, { statusSim: 'sudah_diambil' });
                  setSelectedIds([]);
                }}
                className="px-2.5 py-1 rounded-lg bg-sky-50 text-sky-800 border border-sky-200 font-semibold"
              >
                SIM Diambil
              </button>
              <button
                type="button"
                onClick={() => {
                  onBulkUpdateParticipants(selectedIds, { statusSim: 'sudah_diterima' });
                  setSelectedIds([]);
                }}
                className="px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-800 border border-emerald-200 font-semibold"
              >
                SIM Diterima
              </button>
              <button
                type="button"
                onClick={() => {
                  onBulkUpdateParticipants(selectedIds, { statusKartu: 'Sudah Dicetak' });
                  setSelectedIds([]);
                }}
                className="px-2.5 py-1 rounded-lg bg-slate-100 text-slate-800 font-semibold"
              >
                Kartu Dicetak
              </button>
              {canDelete && (
                <button
                  type="button"
                  onClick={() => {
                    if (window.confirm(`Hapus ${selectedIds.length} peserta terpilih?`)) {
                      onBulkDeleteParticipants(selectedIds);
                      setSelectedIds([]);
                    }
                  }}
                  className="px-2.5 py-1 rounded-lg bg-red-600 text-white font-semibold"
                >
                  Hapus Masal
                </button>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Anti-duplicate Info */}
      <div className="rounded-xl bg-slate-50 border border-slate-200 px-4 py-2.5 text-xs text-slate-600 flex items-center gap-2">
        <ShieldAlert className="w-4 h-4 text-brand-600 shrink-0" />
        <span>
          <strong>Aturan Input:</strong> Nama yang sama <strong>tidak dapat ditambahkan</strong> jika Golongan SIM-nya
          sama (peringatan muncul beserta data yang sudah ada). Vendor kolektif (weekend) hanya melayani{' '}
          <strong>SIM A &amp; SIM C</strong>.
        </span>
      </div>

      {/* Desktop Table */}
      <div className="hidden md:block rounded-2xl bg-white border border-slate-200 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs sm:text-sm">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold uppercase tracking-wide text-slate-500">
                {canModify && (
                  <th className="py-3 px-3 w-9">
                    <input
                      type="checkbox"
                      checked={
                        paginatedList.length > 0 &&
                        paginatedList.every((p) => selectedIds.includes(p.id))
                      }
                      onChange={toggleSelectPage}
                      aria-label="Pilih halaman ini"
                    />
                  </th>
                )}
                <th className="py-3 px-3">No. List / Reg</th>
                <th className="py-3 px-3">Peserta &amp; Tgl Lahir</th>
                <th className="py-3 px-3">Vendor &amp; Subvendor</th>
                <th className="py-3 px-3">Program</th>
                <th className="py-3 px-3">Golongan SIM</th>
                <th className="py-3 px-3 text-right">Tarif</th>
                <th className="py-3 px-3">Kartu &amp; Bayar</th>
                <th className="py-3 px-3">Status SIM</th>
                <th className="py-3 px-3 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {paginatedList.length === 0 ? (
                <tr>
                  <td colSpan={10} className="py-10 text-center text-slate-500">
                    Tidak ada data peserta yang sesuai pencarian / filter.
                  </td>
                </tr>
              ) : (
                paginatedList.map((p) => {
                  const v = vendors.find((ven) => ven.id === p.vendorId);
                  const org = peroranganList.find((o) => o.id === p.peroranganId);
                  const statusObj =
                    SIM_STATUS_OPTIONS.find((s) => s.value === p.statusSim) || SIM_STATUS_OPTIONS[0];
                  const nextAction = getNextStatusAction(p.statusSim);
                  return (
                    <tr key={p.id} className="hover:bg-slate-50/70">
                      {canModify && (
                        <td className="py-3 px-3">
                          <input
                            type="checkbox"
                            checked={selectedIds.includes(p.id)}
                            onChange={() => toggleSelect(p.id)}
                            aria-label={`Pilih ${p.nama}`}
                          />
                        </td>
                      )}
                      <td className="py-3 px-3 whitespace-nowrap">
                        <div className="font-bold text-slate-800">
                          {p.noList ? `#${p.noList}` : '-'} · {p.noReg}
                        </div>
                        <div className="text-[11px] text-slate-400">
                          {formatTanggalPendek(p.tanggalDaftar)}
                        </div>
                      </td>
                      <td className="py-3 px-3">
                        <div className="font-bold text-slate-900">{p.nama}</div>
                        <div className="text-[11px] text-slate-500">
                          Lahir: {p.tanggalLahir ? formatTanggalPendek(p.tanggalLahir) : '-'} · {p.telepon || '-'}
                        </div>
                      </td>
                      <td className="py-3 px-3">
                        <div className="font-bold text-brand-700">{v?.kode || p.vendorId}</div>
                        <div className="text-[11px] text-slate-600">
                          Subvendor:{' '}
                          <span className="font-semibold text-slate-800">
                            {org ? org.nama : 'Langsung'}
                          </span>
                        </div>
                      </td>
                      <td className="py-3 px-3 whitespace-nowrap">
                        <span
                          className={`px-2 py-0.5 rounded-full border text-[11px] font-bold ${
                            p.tipeProses === 'Kolektif'
                              ? 'bg-violet-50 text-violet-700 border-violet-200'
                              : 'bg-sky-50 text-sky-700 border-sky-200'
                          }`}
                        >
                          {p.tipeProses === 'Kolektif' ? 'Kolektif (Wknd)' : 'Harian (Wkdy)'}
                        </span>
                      </td>
                      <td className="py-3 px-3 whitespace-nowrap">
                        <span className="px-2 py-0.5 rounded-lg bg-slate-100 text-slate-800 text-xs font-bold">
                          {p.jenisSim}
                        </span>
                      </td>
                      <td className="py-3 px-3 text-right font-bold text-slate-900 tabular-nums whitespace-nowrap">
                        {formatRupiah(p.tarif)}
                      </td>
                      <td className="py-3 px-3 whitespace-nowrap">
                        <div className="text-[11px] font-semibold text-slate-700">{p.statusKartu}</div>
                        <div
                          className={`text-[11px] font-bold ${
                            p.statusBayar === 'Lunas'
                              ? 'text-emerald-700'
                              : p.statusBayar === 'DP'
                              ? 'text-amber-700'
                              : 'text-red-600'
                          }`}
                        >
                          {p.statusBayar}
                        </div>
                      </td>
                      <td className="py-3 px-3">
                        <div className="flex flex-col items-start gap-1">
                          <span
                            className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full border text-[11px] font-bold ${statusObj.badgeClass}`}
                          >
                            <span className={`w-1.5 h-1.5 rounded-full ${statusObj.dotClass}`} />
                            {statusObj.label}
                          </span>
                          {canModify && nextAction && (
                            <button
                              type="button"
                              onClick={() => onUpdateStatus(p.id, nextAction.next)}
                              className="text-[11px] font-semibold text-brand-600 hover:underline inline-flex items-center gap-0.5"
                            >
                              <span>{nextAction.label}</span>
                              <ArrowRight className="w-3 h-3" />
                            </button>
                          )}
                        </div>
                      </td>
                      <td className="py-3 px-3 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          {canModify && (
                            <button
                              type="button"
                              onClick={() => openEditModal(p)}
                              title="Edit peserta"
                              className="p-1.5 rounded-lg text-slate-500 hover:text-amber-600 hover:bg-amber-50"
                            >
                              <Edit3 className="w-4 h-4" />
                            </button>
                          )}
                          {canDelete && (
                            <button
                              type="button"
                              onClick={() => {
                                if (window.confirm(`Hapus peserta ${p.nama} (${p.jenisSim})?`)) {
                                  onDeleteParticipant(p.id);
                                }
                              }}
                              title="Hapus peserta"
                              className="p-1.5 rounded-lg text-slate-500 hover:text-red-600 hover:bg-red-50"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Mobile Cards */}
      <div className="md:hidden space-y-3">
        {paginatedList.map((p) => {
          const v = vendors.find((ven) => ven.id === p.vendorId);
          const org = peroranganList.find((o) => o.id === p.peroranganId);
          const statusObj = SIM_STATUS_OPTIONS.find((s) => s.value === p.statusSim) || SIM_STATUS_OPTIONS[0];
          const nextAction = getNextStatusAction(p.statusSim);
          return (
            <div key={p.id} className="rounded-2xl bg-white border border-slate-200 p-4 space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="text-[11px] font-semibold text-slate-400">
                    List #{p.noList || '-'} · {p.noReg} · {formatTanggalPendek(p.tanggalDaftar)}
                  </div>
                  <div className="text-base font-bold text-slate-900 mt-0.5">{p.nama}</div>
                  <div className="text-xs text-slate-500">
                    Lahir: {p.tanggalLahir ? formatTanggalPendek(p.tanggalLahir) : '-'} · {p.telepon || '-'}
                  </div>
                  <div className="text-xs text-slate-600 mt-0.5">
                    {v ? `${v.kode} — ${v.nama}` : p.vendorId} · Subvendor:{' '}
                    <strong>{org ? org.nama : 'Langsung'}</strong>
                  </div>
                </div>
                <div className="text-right shrink-0 space-y-1">
                  <span className="block px-2.5 py-1 rounded-lg bg-slate-100 text-slate-800 text-xs font-bold">
                    {p.jenisSim}
                  </span>
                  <span className="block text-[10px] font-bold text-slate-500">{p.tipeProses}</span>
                </div>
              </div>

              <div className="flex items-center justify-between pt-2 border-t border-slate-100">
                <span
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-xs font-bold ${statusObj.badgeClass}`}
                >
                  <span className={`w-1.5 h-1.5 rounded-full ${statusObj.dotClass}`} />
                  {statusObj.label}
                </span>
                <div className="text-right">
                  <div className="text-sm font-extrabold text-slate-900 tabular-nums">{formatRupiah(p.tarif)}</div>
                  <div className="text-[11px] text-slate-500">
                    {p.statusKartu} · {p.statusBayar}
                  </div>
                </div>
              </div>

              {canModify && (
                <div className="flex items-center gap-2 pt-1">
                  {nextAction && (
                    <button
                      type="button"
                      onClick={() => onUpdateStatus(p.id, nextAction.next)}
                      className="flex-1 min-h-[40px] px-3 py-2 rounded-xl bg-brand-600 text-white text-xs font-bold flex items-center justify-center gap-1"
                    >
                      <span>{nextAction.label}</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => openEditModal(p)}
                    className="min-h-[40px] px-3 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700"
                  >
                    Edit
                  </button>
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Pagination Bar (40 peserta per halaman / kertas) */}
      {totalPages > 1 && (
        <div className="rounded-2xl bg-white border border-slate-200 px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs">
          <span className="text-slate-600">
            Menampilkan{' '}
            <strong>
              {(safePage - 1) * PAGE_SIZE + 1}–{Math.min(safePage * PAGE_SIZE, filteredList.length)}
            </strong>{' '}
            dari <strong>{filteredList.length}</strong> peserta (1 kertas = {PAGE_SIZE} peserta)
          </span>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={safePage <= 1}
              onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
              className="px-3 py-1.5 rounded-lg border border-slate-200 disabled:opacity-40 hover:bg-slate-50 font-semibold flex items-center gap-1"
            >
              <ChevronLeft className="w-3.5 h-3.5" /> Sebelumnya
            </button>
            <span className="px-3 py-1.5 font-bold text-slate-800">
              Hal {safePage} / {totalPages}
            </span>
            <button
              type="button"
              disabled={safePage >= totalPages}
              onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
              className="px-3 py-1.5 rounded-lg border border-slate-200 disabled:opacity-40 hover:bg-slate-50 font-semibold flex items-center gap-1"
            >
              Berikutnya <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Add / Edit Participant Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="bg-white rounded-2xl border border-slate-200 w-full max-w-lg max-h-[92vh] overflow-y-auto shadow-2xl">
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between sticky top-0 bg-white z-10">
              <h3 className="text-base font-bold text-slate-900">
                {editingId ? 'Edit Data Peserta SIM' : 'Registrasi Peserta SIM Baru'}
              </h3>
              <button type="button" onClick={() => setModalOpen(false)} className="p-1.5 text-slate-400">
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="p-5 space-y-4">
              <div className="grid grid-cols-3 gap-3">
                <div className="col-span-2">
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    Nama Lengkap Peserta <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    value={form.nama}
                    onChange={(e) => setForm({ ...form, nama: e.target.value })}
                    placeholder="Contoh: Budi Santoso"
                    className={`w-full rounded-xl border px-3 py-2 text-sm ${
                      duplicateCheck.isBlocked ? 'border-red-400 bg-red-50/40' : 'border-slate-200'
                    }`}
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    No. List (Ketik Manual)
                  </label>
                  <input
                    type="text"
                    value={form.noList}
                    onChange={(e) => setForm({ ...form, noList: e.target.value })}
                    placeholder="Mis: 143"
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Tanggal Lahir</label>
                <input
                  type="date"
                  value={form.tanggalLahir}
                  onChange={(e) => setForm({ ...form, tanggalLahir: e.target.value })}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Vendor / Agen</label>
                <div className="flex gap-2">
                  <select
                    value={form.vendorId}
                    disabled={isVendorLocked}
                    onChange={(e) => setForm((prev) => applyVendorSelection(e.target.value, prev))}
                    className="flex-1 rounded-xl border border-slate-200 px-3 py-2 text-sm bg-white disabled:bg-slate-100"
                  >
                    {vendors.map((v) => (
                      <option key={v.id} value={v.id}>
                        {v.kode} — {v.nama} ({v.tipeLayanan || 'Keduanya'})
                      </option>
                    ))}
                  </select>
                  {!isVendorLocked && (
                    <button
                      type="button"
                      onClick={() => setQuickVendorOpen((v) => !v)}
                      title="Tambah vendor baru cepat"
                      className="px-3 py-2 rounded-xl border border-slate-200 hover:bg-slate-100 text-xs font-bold text-brand-700"
                    >
                      + Vendor
                    </button>
                  )}
                </div>

                {quickVendorOpen && (
                  <div className="mt-2 p-3 rounded-xl bg-slate-50 border border-slate-200 grid grid-cols-2 gap-2">
                    <input
                      type="text"
                      maxLength={6}
                      placeholder="Kode (mis: KLM)"
                      value={quickVendorForm.kode}
                      onChange={(e) => setQuickVendorForm({ ...quickVendorForm, kode: e.target.value })}
                      className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs uppercase"
                    />
                    <input
                      type="text"
                      placeholder="Nama Vendor"
                      value={quickVendorForm.nama}
                      onChange={(e) => setQuickVendorForm({ ...quickVendorForm, nama: e.target.value })}
                      className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs"
                    />
                    <select
                      value={quickVendorForm.tipeLayanan}
                      onChange={(e) =>
                        setQuickVendorForm({ ...quickVendorForm, tipeLayanan: e.target.value })
                      }
                      className="col-span-2 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs"
                    >
                      <option value="Kolektif">Khusus Kolektif (Weekend)</option>
                      <option value="Harian">Khusus Harian (Weekday)</option>
                    </select>
                    <button
                      type="button"
                      onClick={handleCreateQuickVendor}
                      className="col-span-2 py-1.5 rounded-lg bg-slate-900 text-white text-xs font-bold"
                    >
                      Simpan Vendor Baru
                    </button>
                  </div>
                )}
              </div>

              {/* Subvendor Selection */}
              <div className="rounded-xl bg-slate-50 border border-slate-200 p-3 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <label className="block text-xs font-semibold text-slate-700">
                    Subvendor (Pembawa)
                  </label>
                  {onAddPerorangan && (
                    <button
                      type="button"
                      onClick={() => setInlineOrgOpen((v) => !v)}
                      className="text-[11px] font-bold text-brand-600 hover:underline"
                    >
                      {inlineOrgOpen ? 'Batal' : '+ Tambah Subvendor'}
                    </button>
                  )}
                </div>

                {inlineOrgOpen ? (
                  <div className="grid grid-cols-1 sm:grid-cols-5 gap-2">
                    <input
                      type="text"
                      value={inlineOrgName}
                      onChange={(e) => setInlineOrgName(e.target.value)}
                      placeholder="Nama subvendor..."
                      className="sm:col-span-2 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs"
                    />
                    <input
                      type="text"
                      value={inlineOrgPhone}
                      onChange={(e) => setInlineOrgPhone(e.target.value)}
                      placeholder="No. HP (opsional)"
                      className="sm:col-span-2 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs"
                    />
                    <button
                      type="button"
                      onClick={handleQuickCreateOrg}
                      className="rounded-lg bg-brand-600 text-white text-xs font-bold px-3 py-1.5"
                    >
                      Simpan
                    </button>
                  </div>
                ) : (
                  <select
                    value={form.peroranganId}
                    onChange={(e) => setForm({ ...form, peroranganId: e.target.value })}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm bg-white"
                  >
                    <option value="">Langsung via Vendor (Tanpa Subvendor)</option>
                    {modalVendorAnakList.map((o) => (
                      <option key={o.id} value={o.id}>
                        {o.nama} {o.wilayah && o.wilayah !== '-' ? `(${o.wilayah})` : ''}
                      </option>
                    ))}
                  </select>
                )}
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    Program (Harian / Kolektif)
                  </label>
                  <select
                    value={form.tipeProses}
                    disabled={Boolean(vendorTipeLock)}
                    onChange={(e) => handleJenisOrTipeChange(form.jenisSim, e.target.value)}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm bg-white disabled:bg-slate-100"
                  >
                    <option value="Kolektif">Kolektif (Weekend)</option>
                    <option value="Harian">Harian (Weekday)</option>
                  </select>
                  {vendorTipeLock && (
                    <div className="text-[11px] text-slate-500 mt-1 flex items-center gap-1">
                      <Lock className="w-3 h-3" /> Vendor ini khusus {vendorTipeLock}
                    </div>
                  )}
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">Golongan SIM</label>
                  <select
                    value={form.jenisSim}
                    onChange={(e) => handleJenisOrTipeChange(e.target.value, form.tipeProses)}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm bg-white"
                  >
                    {allowedModalSims.map((j) => (
                      <option key={j} value={j}>
                        {j}
                      </option>
                    ))}
                  </select>
                  {form.tipeProses === 'Kolektif' && (
                    <div className="text-[11px] text-violet-700 mt-1">
                      Kolektif hanya melayani SIM A &amp; SIM C
                    </div>
                  )}
                </div>
              </div>

              {/* Duplicate Guard Warning + Existing Record Preview */}
              {duplicateCheck.isBlocked && duplicateCheck.exactDuplicate && (
                <div className="rounded-xl border border-red-300 bg-red-50 p-3.5 text-xs text-red-900 space-y-2">
                  <div className="flex items-start gap-2">
                    <AlertTriangle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                    <div>
                      <div className="font-extrabold">
                        PERINGATAN: Data Duplikat — Nama, Golongan SIM &amp; Tanggal Lahir Sama!
                      </div>
                      <p className="text-red-800 mt-0.5">
                        Jika peserta adalah orang berbeda dengan nama sama, silakan isi{' '}
                        <strong>Tanggal Lahir</strong> yang berbeda agar dapat disimpan.
                      </p>
                    </div>
                  </div>
                  <div className="rounded-lg bg-white border border-red-200 p-2.5 grid grid-cols-2 gap-x-3 gap-y-1 text-[11px]">
                    <div>
                      <span className="text-slate-500">No. Reg / List:</span>{' '}
                      <strong>
                        {duplicateCheck.exactDuplicate.noReg} / #{duplicateCheck.exactDuplicate.noList || '-'}
                      </strong>
                    </div>
                    <div>
                      <span className="text-slate-500">Golongan SIM:</span>{' '}
                      <strong>{duplicateCheck.exactDuplicate.jenisSim}</strong>
                    </div>
                    <div>
                      <span className="text-slate-500">Nama:</span>{' '}
                      <strong>{duplicateCheck.exactDuplicate.nama}</strong>
                    </div>
                    <div>
                      <span className="text-slate-500">Tgl Lahir:</span>{' '}
                      <strong>
                        {duplicateCheck.exactDuplicate.tanggalLahir
                          ? formatTanggalPendek(duplicateCheck.exactDuplicate.tanggalLahir)
                          : '-'}
                      </strong>
                    </div>
                    <div>
                      <span className="text-slate-500">Vendor:</span>{' '}
                      <strong>
                        {dupVendor ? `${dupVendor.kode} — ${dupVendor.nama}` : duplicateCheck.exactDuplicate.vendorId}
                      </strong>
                    </div>
                    <div>
                      <span className="text-slate-500">Subvendor:</span>{' '}
                      <strong>{dupAnak ? dupAnak.nama : 'Langsung'}</strong>
                    </div>
                    <div>
                      <span className="text-slate-500">Tgl Daftar:</span>{' '}
                      <strong>{formatTanggalPendek(duplicateCheck.exactDuplicate.tanggalDaftar)}</strong>
                    </div>
                    <div>
                      <span className="text-slate-500">Status SIM:</span> <strong>{dupStatus}</strong>
                    </div>
                  </div>
                </div>
              )}

              {!duplicateCheck.isBlocked && duplicateCheck.sameNameDiffSim.length > 0 && (
                <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-800 space-y-1">
                  <div className="flex items-start gap-2 font-semibold">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                    <span>
                      Nama ini sudah terdaftar untuk{' '}
                      <strong>{duplicateCheck.sameNameDiffSim.map((d) => d.jenisSim).join(', ')}</strong>.
                      Pendaftaran <strong>{form.jenisSim}</strong> diperbolehkan karena Golongan SIM berbeda.
                    </span>
                  </div>
                </div>
              )}

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">Tarif Biaya (Rp)</label>
                  <input
                    type="number"
                    min="0"
                    step="1000"
                    value={form.tarif}
                    onChange={(e) => setForm({ ...form, tarif: e.target.value })}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm tabular-nums"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">Tanggal Daftar</label>
                  <input
                    type="date"
                    value={form.tanggalDaftar}
                    onChange={(e) => setForm({ ...form, tanggalDaftar: e.target.value })}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                    required
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">Status SIM</label>
                  <select
                    value={form.statusSim}
                    onChange={(e) => setForm({ ...form, statusSim: e.target.value })}
                    className="w-full rounded-xl border border-slate-200 px-2.5 py-2 text-xs bg-white"
                  >
                    {SIM_STATUS_OPTIONS.map((s) => (
                      <option key={s.value} value={s.value}>
                        {s.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">Status Kartu</label>
                  <select
                    value={form.statusKartu}
                    onChange={(e) => setForm({ ...form, statusKartu: e.target.value })}
                    className="w-full rounded-xl border border-slate-200 px-2.5 py-2 text-xs bg-white"
                  >
                    <option value="Belum Dicetak">Belum Dicetak</option>
                    <option value="Sudah Dicetak">Sudah Dicetak</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">Status Bayar</label>
                  {editingId ? (
                    <div className="rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-2 text-xs font-bold text-slate-700">
                      {form.statusBayar || 'Belum Bayar'}
                    </div>
                  ) : (
                    <select
                      value={form.statusBayar}
                      onChange={(e) => setForm({ ...form, statusBayar: e.target.value })}
                      className="w-full rounded-xl border border-slate-200 px-2.5 py-2 text-xs bg-white font-semibold"
                    >
                      <option value="Belum Bayar">Belum Bayar</option>
                      <option value="Lunas">Langsung Lunas</option>
                    </select>
                  )}
                </div>
              </div>

              <div className="rounded-xl bg-blue-50/70 border border-blue-200 px-3 py-2 text-[11px] text-slate-700">
                {editingId ? (
                  <>
                    Perubahan cicilan / pelunasan dikelola terpusat di menu{' '}
                    <strong className="text-brand-700">Piutang &amp; Tagihan</strong>.
                    <span className="ml-1 tabular-nums">
                      (Terbayar saat ini: <strong>{formatRupiah(Number(form.jumlahBayar) || 0)}</strong>)
                    </span>
                  </>
                ) : (
                  <>
                    Pilih <strong>Langsung Lunas</strong> jika peserta sudah membayar penuh saat daftar (otomatis
                    tercatat ke Pembayaran &amp; Kas Fisik), atau biarkan <strong>Belum Bayar</strong> untuk dicicil di{' '}
                    <strong className="text-brand-700">Piutang &amp; Tagihan</strong>.
                  </>
                )}
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Catatan</label>
                <input
                  type="text"
                  value={form.catatan}
                  onChange={(e) => setForm({ ...form, catatan: e.target.value })}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={duplicateCheck.isBlocked || !form.nama.trim()}
                  className="px-5 py-2 rounded-xl bg-brand-600 hover:bg-brand-700 disabled:bg-slate-300 disabled:cursor-not-allowed text-white text-xs font-bold"
                >
                  {editingId ? 'Simpan Perubahan' : 'Daftarkan Peserta'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Printable PDF Modal — 40 Peserta per Kertas (Keseluruhan atau Per Vendor) */}
      {printMode && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="bg-white rounded-2xl border border-slate-200 w-full max-w-5xl max-h-[92vh] overflow-y-auto shadow-2xl">
            <div className="px-5 py-3.5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2 bg-slate-50 no-print sticky top-0 z-10">
              <div>
                <h3 className="text-sm font-bold text-slate-900">
                  Pratinjau Cetak Daftar Peserta ({printMode.toUpperCase()} —{' '}
                  {exportScope === 'PER_VENDOR' ? `${printVendorGroups.length} Vendor` : `${printPages.length} Kertas`}, Maks{' '}
                  {PAGE_SIZE} Peserta/Kertas)
                </h3>
                {printMode === 'kedalam' && (
                  <p className="text-[11px] text-slate-500">
                    Mode KEDALAM hanya menampilkan No. List, Nama, dan Golongan SIM.
                  </p>
                )}
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <select
                  aria-label="Mode Print Vendor"
                  value={exportScope}
                  onChange={(e) => setExportScope(e.target.value)}
                  className="rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-bold text-slate-700"
                >
                  <option value="ALL">Keseluruhan (1 Tabel)</option>
                  <option value="PER_VENDOR">Per Vendor (Beda Tabel)</option>
                </select>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="px-3.5 py-1.5 rounded-xl bg-brand-600 text-white text-xs font-bold flex items-center gap-1.5"
                >
                  <Printer className="w-3.5 h-3.5" /> Cetak / Simpan PDF
                </button>
                <button type="button" onClick={() => setPrintMode(null)} className="p-1.5 text-slate-500">
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div id="printable-kwitansi" className="p-6 space-y-6 bg-white">
              {printVendorGroups.map((group, groupIdx) => (
                <React.Fragment key={group.key}>
                  {group.pages.map((pageRows, pageIdx) => {
                    const isVeryLast =
                      groupIdx === printVendorGroups.length - 1 && pageIdx === group.pages.length - 1;
                    return (
                      <div
                        key={`${group.key}-${pageIdx}`}
                        className="space-y-3"
                        style={!isVeryLast ? { pageBreakAfter: 'always' } : undefined}
                      >
                        <div className="border-b border-slate-300 pb-2 flex justify-between items-start">
                          <div>
                            <h2 className="text-base font-extrabold text-slate-900">
                              {systemSettings?.namaPerusahaan || 'Gudang 70'}
                            </h2>
                            <p className="text-[11px] text-slate-600">
                              Daftar Peserta SIM ({printMode.toUpperCase()})
                              {exportScope === 'PER_VENDOR' ? ` · Vendor: ${group.title}` : ''} · Kertas{' '}
                              {pageIdx + 1} dari {group.pages.length} ({pageRows.length} peserta)
                            </p>
                          </div>
                          <div className="text-[11px] text-right text-slate-500">
                            {formatTanggalPendek(getTodayISO())}
                          </div>
                        </div>

                        <table className="w-full text-[11px] border-collapse border border-slate-300">
                          <thead>
                            {printMode === 'kedalam' ? (
                              <tr className="bg-slate-100">
                                <th className="border border-slate-300 p-2 text-left w-28">No. List</th>
                                <th className="border border-slate-300 p-2 text-left">Nama</th>
                                <th className="border border-slate-300 p-2 text-left w-36">Golongan SIM</th>
                              </tr>
                            ) : (
                              <tr className="bg-slate-100">
                                <th className="border border-slate-300 p-1.5 text-left">No</th>
                                <th className="border border-slate-300 p-1.5 text-left">No. List</th>
                                <th className="border border-slate-300 p-1.5 text-left">Nama Peserta</th>
                                <th className="border border-slate-300 p-1.5 text-left">Tgl Lahir</th>
                                <th className="border border-slate-300 p-1.5 text-left">Golongan SIM</th>
                                <th className="border border-slate-300 p-1.5 text-left">Tipe</th>
                                <th className="border border-slate-300 p-1.5 text-left">Vendor / Subvendor</th>
                                <th className="border border-slate-300 p-1.5 text-left">Status SIM</th>
                                <th className="border border-slate-300 p-1.5 text-right">Tarif</th>
                                {printMode === 'internal' && (
                                  <th className="border border-slate-300 p-1.5 text-right">Biaya Proses</th>
                                )}
                              </tr>
                            )}
                          </thead>
                          <tbody>
                            {pageRows.map((p, idx) => {
                              const v = vendors.find((ven) => ven.id === p.vendorId);
                              const org = peroranganList.find((o) => o.id === p.peroranganId);
                              const st =
                                SIM_STATUS_OPTIONS.find((s) => s.value === p.statusSim)?.shortLabel || p.statusSim;
                              const globalNo = pageIdx * PAGE_SIZE + idx + 1;
                              if (printMode === 'kedalam') {
                                return (
                                  <tr key={p.id}>
                                    <td className="border border-slate-300 p-2 font-semibold">
                                      {p.noList || p.noReg}
                                    </td>
                                    <td className="border border-slate-300 p-2 font-semibold">{p.nama}</td>
                                    <td className="border border-slate-300 p-2 font-bold">{p.jenisSim}</td>
                                  </tr>
                                );
                              }
                              return (
                                <tr key={p.id}>
                                  <td className="border border-slate-300 p-1.5">{globalNo}</td>
                                  <td className="border border-slate-300 p-1.5">{p.noList || p.noReg}</td>
                                  <td className="border border-slate-300 p-1.5 font-semibold">{p.nama}</td>
                                  <td className="border border-slate-300 p-1.5">
                                    {p.tanggalLahir ? formatTanggalPendek(p.tanggalLahir) : '-'}
                                  </td>
                                  <td className="border border-slate-300 p-1.5 font-semibold">{p.jenisSim}</td>
                                  <td className="border border-slate-300 p-1.5">{p.tipeProses}</td>
                                  <td className="border border-slate-300 p-1.5">
                                    {v?.kode || p.vendorId}
                                    {org ? ` / ${org.nama}` : ''}
                                  </td>
                                  <td className="border border-slate-300 p-1.5">{st}</td>
                                  <td className="border border-slate-300 p-1.5 text-right tabular-nums">
                                    {formatRupiah(p.tarif)}
                                  </td>
                                  {printMode === 'internal' && (
                                    <td className="border border-slate-300 p-1.5 text-right tabular-nums">
                                      {formatRupiah(sumCostComponents(p.costs))}
                                    </td>
                                  )}
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
                    );
                  })}
                </React.Fragment>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
