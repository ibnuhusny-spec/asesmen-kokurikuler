import { useEffect, useState, useMemo } from 'react'
import { supabase } from './lib/supabase'
import { DIMENSIONS, computeStudentDimensionAverages, buildSmartNarrative, DEFAULT_7KAIH_ACTIVITIES } from './lib/constants'
import { exportFullColourExcel } from './lib/excelExport'
import AuthScreen from './components/AuthScreen'
import SchoolModal from './components/SchoolModal'

export default function App() {
  const [session, setSession] = useState(null)
  const [loadingAuth, setLoadingAuth] = useState(true)
  const [loadingData, setLoadingData] = useState(false)
  const [seeding7Kaih, setSeeding7Kaih] = useState(false)
  const [studentSearch, setStudentSearch] = useState('')

  const [school, setSchool] = useState(null)
  const [students, setStudents] = useState([])
  const [activities, setActivities] = useState([])
  const [weeks, setWeeks] = useState([])
  const [scoresMap, setScoresMap] = useState({})
  const [descriptionsMap, setDescriptionsMap] = useState({})

  const [activeTab, setActiveTab] = useState('panduan')
  const [showSchoolModal, setShowSchoolModal] = useState(false)
  const [toast, setToast] = useState('')

  const [rubrikFilter, setRubrikFilter] = useState('ALL')
  const [showActModal, setShowActModal] = useState(false)
  const [actForm, setActForm] = useState({
    id: '', jalur: 'LAINNYA', name: '', mapel: '', dimensions: ['Keimanan', 'Kemandirian'],
    r4: 'Sangat konsisten, mandiri, dan menjadi teladan dalam kegiatan.',
    r3: 'Melaksanakan kegiatan dengan baik dan sesuai harapan.',
    r2: 'Mulai menunjukkan perkembangan namun masih perlu diingatkan.',
    r1: 'Memerlukan bimbingan dan pendampingan khusus.'
  })

  const [newStudentName, setNewStudentName] = useState('')
  const [newStudentNis, setNewStudentNis] = useState('')
  const [bulkText, setBulkText] = useState('')
  const [showBulkModal, setShowBulkModal] = useState(false)
  const [genSem, setGenSem] = useState('S2')
  const [genMonth, setGenMonth] = useState('2026-04')

  const [selectedWeek, setSelectedWeek] = useState('')
  const [inputJalur, setInputJalur] = useState('7KAIH')
  const [unsavedScores, setUnsavedScores] = useState(false)
  const [savingScores, setSavingScores] = useState(false)

  const [descStudentId, setDescStudentId] = useState('')
  const [descPeriodType, setDescPeriodType] = useState('ALL')
  const [descPeriodVal, setDescPeriodVal] = useState('ALL')
  const [descStyle, setDescStyle] = useState('formal')
  const [descNotes, setDescNotes] = useState('')
  const [descOutput, setDescOutput] = useState('')

  const [rekapType, setRekapType] = useState('ALL')
  const [rekapPeriodVal, setRekapPeriodVal] = useState('ALL')

  function notify(msg) {
    setToast(msg)
    setTimeout(() => setToast(''), 2600)
  }

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session)
      setLoadingAuth(false)
    })
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setSession(session)
    })
    return () => subscription.unsubscribe()
  }, [])

  const userId = session?.user?.id

  useEffect(() => {
    if (userId) fetchAllSchoolData(false)
  }, [userId])

  async function fetchAllSchoolData(isManual = false) {
    if (!isManual) setLoadingData(true)
    const { data: profile } = await supabase
      .from('profiles')
      .select('school_id')
      .eq('id', session.user.id)
      .single()

    if (!profile) { setLoadingData(false); return }
    const sid = profile.school_id

    const [schRes, stRes, actRes, wkRes, scRes, descRes] = await Promise.all([
      supabase.from('schools').select('*').eq('id', sid).single(),
      supabase.from('students').select('*').eq('school_id', sid).order('name'),
      supabase.from('activities').select('*').eq('school_id', sid).order('created_at'),
      supabase.from('weeks').select('*').eq('school_id', sid).order('code'),
      supabase.from('assessments').select('*').eq('school_id', sid),
      supabase.from('descriptions').select('*').eq('school_id', sid)
    ])

    if (schRes.data) setSchool(schRes.data)
    if (stRes.data) {
      setStudents(stRes.data)
      if (stRes.data.length > 0 && !descStudentId) setDescStudentId(stRes.data[0].id)
    }
    if (actRes.data) setActivities(actRes.data)
    if (wkRes.data) {
      setWeeks(wkRes.data)
      if (wkRes.data.length > 0 && !selectedWeek) setSelectedWeek(wkRes.data[0].code)
    }

    const sMap = {}
      ; (scRes.data || []).forEach(row => {
        if (!sMap[row.week_code]) sMap[row.week_code] = {}
        if (!sMap[row.week_code][row.student_id]) sMap[row.week_code][row.student_id] = {}
        sMap[row.week_code][row.student_id][row.activity_id] = row.score
      })
    setScoresMap(sMap)

    const dMap = {}
      ; (descRes.data || []).forEach(row => {
        dMap[`${row.student_id}__${row.period_type}__${row.period_val}`] = row
      })
    setDescriptionsMap(dMap)
    setLoadingData(false)
    if (isManual) notify('Data berhasil disinkronkan dari Supabase!')
  }

  function getFilteredWeekCodes(type, val) {
    const allCodes = weeks.map(w => w.code)
    if (type === 'ALL') return allCodes
    if (type === 'MONTH') return allCodes.filter(c => c.split('-')[1] === val)
    if (type === 'SEMESTER') return allCodes.filter(c => c.split('-')[0] === val)
    return allCodes
  }

  const availableMonths = useMemo(() => {
    return [...new Set(weeks.map(w => w.code.split('-')[1]).filter(Boolean))]
  }, [weeks])

  const availableSemesters = useMemo(() => {
    return [...new Set(weeks.map(w => w.code.split('-')[0]).filter(Boolean))]
  }, [weeks])

  useEffect(() => {
    if (!descStudentId) return
    const st = students.find(s => s.id === descStudentId)
    if (!st) return
    const key = `${descStudentId}__${descPeriodType}__${descPeriodVal}`
    const saved = descriptionsMap[key]
    setDescNotes(saved?.teacher_notes || '')
    if (saved?.narrative) {
      setDescOutput(saved.narrative)
    } else {
      const avgs = computeStudentDimensionAverages(st.id, getFilteredWeekCodes(descPeriodType, descPeriodVal), activities, scoresMap)
      setDescOutput(buildSmartNarrative(st.name, avgs, descStyle, saved?.teacher_notes || ''))
    }
  }, [descStudentId, descPeriodType, descPeriodVal, descriptionsMap])

  if (loadingAuth) {
    return <div className="min-h-screen flex items-center justify-center text-sm font-semibold text-slate-600">Memuat sesi...</div>
  }
  if (!session) return <AuthScreen />
  if (loadingData || !school) {
    return <div className="min-h-screen flex items-center justify-center text-sm font-semibold text-slate-600">Memuat data sekolah dari Supabase...</div>
  }

  async function handleSaveActivity(e) {
    e.preventDefault()
    if (actForm.dimensions.length === 0) return alert('Pilih minimal 1 dimensi profil lulusan.')
    const payload = {
      school_id: school.id,
      jalur: actForm.jalur,
      name: actForm.name.trim(),
      mapel: actForm.mapel.trim(),
      dimensions: actForm.dimensions,
      r4: actForm.r4.trim(),
      r3: actForm.r3.trim(),
      r2: actForm.r2.trim(),
      r1: actForm.r1.trim()
    }
    if (actForm.id) {
      const { data } = await supabase.from('activities').update(payload).eq('id', actForm.id).select().single()
      if (data) setActivities(prev => prev.map(a => (a.id === data.id ? data : a)))
    } else {
      const { data } = await supabase.from('activities').insert(payload).select().single()
      if (data) setActivities(prev => [...prev, data])
    }
    setShowActModal(false)
    notify('Kegiatan & rubrik disimpan ke cloud!')
  }

  async function handleDeleteActivity(id) {
    if (!confirm('Hapus kegiatan ini?')) return
    await supabase.from('activities').delete().eq('id', id)
    setActivities(prev => prev.filter(a => a.id !== id))
    notify('Kegiatan dihapus.')
  }

  async function handleSeed7KAIH() {
    const existingNames = new Set(
      activities.filter(a => a.jalur === '7KAIH').map(a => a.name.trim().toLowerCase())
    )
    const missing = DEFAULT_7KAIH_ACTIVITIES.filter(
      item => !existingNames.has(item.name.trim().toLowerCase())
    )
    if (missing.length === 0) {
      notify('Semua 7 KAIH sudah tersedia!')
      return
    }
    setSeeding7Kaih(true)
    const payloads = missing.map(item => ({
      school_id: school.id,
      jalur: item.jalur,
      name: item.name,
      mapel: item.mapel,
      dimensions: item.dimensions,
      r4: item.r4,
      r3: item.r3,
      r2: item.r2,
      r1: item.r1
    }))
    const { data, error } = await supabase.from('activities').insert(payloads).select()
    setSeeding7Kaih(false)
    if (error) {
      alert('Gagal mengisi 7 KAIH: ' + error.message)
      return
    }
    if (data) {
      setActivities(prev => [...prev, ...data])
      notify(`${data.length} kebiasaan 7 KAIH berhasil ditambahkan!`)
    }
  }

  async function handleAddStudent(e) {
    e.preventDefault()
    if (!newStudentName.trim()) return
    const { data } = await supabase.from('students').insert({
      school_id: school.id,
      name: newStudentName.trim().toUpperCase(),
      nis: newStudentNis.trim()
    }).select().single()
    if (data) {
      setStudents(prev => [...prev, data].sort((a, b) => a.name.localeCompare(b.name)))
      setNewStudentName('')
      setNewStudentNis('')
      notify('Murid ditambahkan.')
    }
  }

  async function handleBulkImportStudents() {
    const names = bulkText.split(/\r?\n/).map(l => l.trim().toUpperCase()).filter(Boolean)
    if (names.length === 0) return
    const existing = new Set(students.map(s => s.name))
    const rows = names.filter(n => !existing.has(n)).map(name => ({ school_id: school.id, name, nis: '' }))
    if (rows.length > 0) {
      const { data } = await supabase.from('students').insert(rows).select()
      if (data) setStudents(prev => [...prev, ...data].sort((a, b) => a.name.localeCompare(b.name)))
    }
    setBulkText('')
    setShowBulkModal(false)
    notify(`${rows.length} murid baru diimpor.`)
  }

  async function handleDeleteStudent(id) {
    if (!confirm('Hapus murid ini?')) return
    await supabase.from('students').delete().eq('id', id)
    setStudents(prev => prev.filter(s => s.id !== id))
  }

  async function handleGenerateWeeks() {
    if (!genMonth) return
    const ym = genMonth.replace('-', '')
    const existing = new Set(weeks.map(w => w.code))
    const toInsert = []
    for (let p = 1; p <= 4; p++) {
      const code = `${genSem}-${ym}-P${p}`
      if (!existing.has(code)) toInsert.push({ school_id: school.id, code })
    }
    if (toInsert.length > 0) {
      const { data } = await supabase.from('weeks').insert(toInsert).select()
      if (data) setWeeks(prev => [...prev, ...data].sort((a, b) => a.code.localeCompare(b.code)))
    }
    notify(`${toInsert.length} kode pekan baru ditambahkan.`)
  }

  function toggleScoreLocal(studentId, activityId, val) {
    setScoresMap(prev => {
      const next = { ...prev }
      if (!next[selectedWeek]) next[selectedWeek] = {}
      if (!next[selectedWeek][studentId]) next[selectedWeek][studentId] = {}
      if (next[selectedWeek][studentId][activityId] === val) {
        delete next[selectedWeek][studentId][activityId]
      } else {
        next[selectedWeek][studentId][activityId] = val
      }
      return next
    })
    setUnsavedScores(true)
  }

  function fillAllCurrentJalur(val) {
    const acts = activities.filter(a => a.jalur === inputJalur)
    setScoresMap(prev => {
      const next = { ...prev }
      if (!next[selectedWeek]) next[selectedWeek] = {}
      students.forEach(st => {
        if (!next[selectedWeek][st.id]) next[selectedWeek][st.id] = {}
        acts.forEach(a => { next[selectedWeek][st.id][a.id] = val })
      })
      return next
    })
    setUnsavedScores(true)
  }

  async function saveWeekScoresToSupabase() {
    if (!selectedWeek) return
    setSavingScores(true)
    const weekData = scoresMap[selectedWeek] || {}
    const upsertRows = []

    students.forEach(st => {
      const stSc = weekData[st.id] || {}
      Object.entries(stSc).forEach(([actId, score]) => {
        if (score >= 1 && score <= 4) {
          upsertRows.push({
            school_id: school.id,
            week_code: selectedWeek,
            student_id: st.id,
            activity_id: actId,
            score: Number(score)
          })
        }
      })
    })

    await supabase.from('assessments').delete().eq('school_id', school.id).eq('week_code', selectedWeek)
    if (upsertRows.length > 0) {
      await supabase.from('assessments').insert(upsertRows)
    }

    setSavingScores(false)
    setUnsavedScores(false)
    notify(`Penilaian pekan ${selectedWeek} tersimpan ke database!`)
  }

  async function handleSaveSingleDescription(customText = descOutput, notesText = descNotes) {
    const key = `${descStudentId}__${descPeriodType}__${descPeriodVal}`
    const payload = {
      school_id: school.id,
      student_id: descStudentId,
      period_type: descPeriodType,
      period_val: descPeriodVal,
      teacher_notes: notesText,
      narrative: customText
    }
    const { data } = await supabase
      .from('descriptions')
      .upsert(payload, { onConflict: 'school_id,student_id,period_type,period_val' })
      .select()
      .single()

    if (data) {
      setDescriptionsMap(prev => ({ ...prev, [key]: data }))
      notify('Deskripsi rapor disimpan ke cloud!')
    }
  }

  function handleGenerateSingle() {
    const st = students.find(s => s.id === descStudentId)
    if (!st) return
    const avgs = computeStudentDimensionAverages(st.id, getFilteredWeekCodes(descPeriodType, descPeriodVal), activities, scoresMap)
    const text = buildSmartNarrative(st.name, avgs, descStyle, descNotes)
    setDescOutput(text)
    handleSaveSingleDescription(text, descNotes)
  }

  async function handleGenerateBatchAll() {
    const targetCodes = getFilteredWeekCodes(descPeriodType, descPeriodVal)
    const rows = students.map(st => {
      const key = `${st.id}__${descPeriodType}__${descPeriodVal}`
      const existingNotes = descriptionsMap[key]?.teacher_notes || ''
      const avgs = computeStudentDimensionAverages(st.id, targetCodes, activities, scoresMap)
      return {
        school_id: school.id,
        student_id: st.id,
        period_type: descPeriodType,
        period_val: descPeriodVal,
        teacher_notes: existingNotes,
        narrative: buildSmartNarrative(st.name, avgs, descStyle, existingNotes)
      }
    })
    const { data } = await supabase
      .from('descriptions')
      .upsert(rows, { onConflict: 'school_id,student_id,period_type,period_val' })
      .select()

    if (data) {
      const updated = { ...descriptionsMap }
      data.forEach(r => { updated[`${r.student_id}__${r.period_type}__${r.period_val}`] = r })
      setDescriptionsMap(updated)
      notify(`Deskripsi otomatis ${data.length} murid berhasil disimpan!`)
    }
  }

  const currentJalurActivities = activities.filter(a => a.jalur === inputJalur)
  const rekapWeekCodes = getFilteredWeekCodes(rekapType, rekapPeriodVal)

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      <header className="bg-slate-900 text-white shadow-md sticky top-0 z-30 no-print">
        <div className="max-w-7xl mx-auto px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-xl bg-emerald-500 flex items-center justify-center font-extrabold text-slate-950 overflow-hidden shrink-0">
              {school.logo_url ? (
                <img src={school.logo_url} alt="Logo" className="w-full h-full object-contain bg-white p-0.5" />
              ) : (
                <span>AK</span>
              )}
            </div>
            <div>
              <h1 className="text-base sm:text-lg font-bold">Asesmen Kokurikuler SD</h1>
              <p className="text-xs text-slate-400">{school.name} • Cloud Supabase</p>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <button
              onClick={() => fetchAllSchoolData(true)}
              title="Sinkronkan ulang data dari server"
              className="text-xs bg-slate-800 hover:bg-slate-700 text-emerald-300 border border-slate-700 px-3 py-1.5 rounded-lg font-semibold"
            >
              🔄 Refresh
            </button>
            <button onClick={() => setShowSchoolModal(true)} className="text-xs bg-indigo-600 hover:bg-indigo-500 px-3 py-1.5 rounded-lg font-semibold">
              🏫 Identitas &amp; Logo
            </button>
            <button
              onClick={() => exportFullColourExcel({ school, students, activities, weeks, scoresMap, descriptionsMap })}
              className="text-xs bg-emerald-600 hover:bg-emerald-500 px-3 py-1.5 rounded-lg font-semibold"
            >
              📊 Export Excel Full Colour
            </button>
            <button onClick={() => supabase.auth.signOut()} className="text-xs bg-slate-800 hover:bg-slate-700 px-3 py-1.5 rounded-lg border border-slate-700">
              Keluar
            </button>
          </div>
        </div>

        <div className="bg-slate-800 border-t border-slate-700">
          <div className="max-w-7xl mx-auto px-4 flex overflow-x-auto gap-1 py-1.5">
            {[
              { id: 'panduan', label: '1. Panduan & Rubrik' },
              { id: 'master', label: '2. Data Murid & Pekan' },
              { id: 'input', label: '3. Input Penilaian' },
              { id: 'deskripsi', label: '4. Deskripsi Otomatis' },
              { id: 'rekap', label: '5. Rekap & Cetak Rapor' }
            ].map(tab => (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`px-3.5 py-2 rounded-lg text-xs sm:text-sm font-semibold whitespace-nowrap transition ${activeTab === tab.id ? 'bg-emerald-500 text-slate-950' : 'text-slate-300 hover:bg-slate-700'
                  }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 py-6">
        {activeTab === 'panduan' && (
          <div className="space-y-6">
            <div className="bg-slate-900 text-white rounded-2xl p-6 space-y-3">
              <span className="text-xs font-bold uppercase px-2.5 py-1 rounded bg-emerald-500/20 text-emerald-300">Permendikdasmen No. 13 Tahun 2025</span>
              <h2 className="text-xl font-bold">3 Jalur Kokurikuler: 7 KAIH, Lintas Mapel &amp; Cara Lainnya</h2>
              <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
                Satuan pendidikan bebas menambahkan program pada jalur <strong>Lintas Disiplin Ilmu</strong> maupun <strong>Cara Lainnya</strong> (kekhasan sekolah/yayasan seperti Tahsin &amp; Tahfizh, Adab Islami, atau Kepanduan) yang terhubung ke 8 Dimensi Profil Lulusan.
              </p>
            </div>

            <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap gap-1.5">
                  {['ALL', '7KAIH', 'LINTAS', 'LAINNYA'].map(f => {
                    const count = f === 'ALL' ? activities.length : activities.filter(a => a.jalur === f).length
                    return (
                      <button
                        key={f}
                        onClick={() => setRubrikFilter(f)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-semibold ${rubrikFilter === f ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-700'
                          }`}
                      >
                        {f === 'ALL' ? 'Semua Jalur' : f === '7KAIH' ? '7 KAIH' : f === 'LINTAS' ? 'Lintas Mapel' : 'Cara Lainnya'} ({count})
                      </button>
                    )
                  })}
                </div>
                <button
                  onClick={() => {
                    setActForm({
                      id: '', jalur: 'LAINNYA', name: '', mapel: '', dimensions: ['Keimanan', 'Kemandirian'],
                      r4: 'Sangat konsisten, mandiri, dan menjadi teladan dalam kegiatan.',
                      r3: 'Melaksanakan kegiatan dengan baik dan sesuai harapan.',
                      r2: 'Mulai menunjukkan perkembangan namun masih perlu diingatkan.',
                      r1: 'Memerlukan bimbingan dan pendampingan khusus.'
                    })
                    setShowActModal(true)
                  }}
                  className="bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold px-3.5 py-2 rounded-lg"
                >
                  + Tambah Kegiatan / Cara Lainnya
                </button>
              </div>

              {activities.filter(a => a.jalur === '7KAIH').length < 7 && (
                <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h4 className="text-sm font-bold text-emerald-900">7 Kebiasaan Anak Indonesia Hebat (7 KAIH) Belum Lengkap</h4>
                    <p className="text-xs text-emerald-700 mt-0.5">
                      Isi otomatis 7 kebiasaan (Bangun Pagi, Beribadah, Berolahraga, Makan Sehat &amp; Bergizi, Gemar Belajar, Bermasyarakat, Tidur Cepat) beserta rubrik &amp; dimensinya.
                    </p>
                  </div>
                  <button
                    onClick={handleSeed7KAIH}
                    disabled={seeding7Kaih}
                    className="bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white text-xs font-bold px-4 py-2 rounded-lg shadow-xs"
                  >
                    {seeding7Kaih ? 'Mengisi...' : '✨ Isi Otomatis 7 KAIH'}
                  </button>
                </div>
              )}

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {activities
                  .filter(a => rubrikFilter === 'ALL' || a.jalur === rubrikFilter)
                  .map(act => (
                    <div key={act.id} className="border border-slate-200 rounded-xl p-4 bg-slate-50/50 space-y-2">
                      <div className="flex justify-between items-start gap-2">
                        <div>
                          <span className="text-[11px] font-bold px-2 py-0.5 rounded bg-emerald-100 text-emerald-800">{act.jalur}</span>
                          <h4 className="font-bold text-sm text-slate-900 mt-1">{act.name}</h4>
                          <p className="text-xs text-slate-500">{act.mapel}</p>
                        </div>
                        <div className="flex gap-1 text-xs">
                          <button onClick={() => { setActForm(act); setShowActModal(true) }} className="text-emerald-700 font-semibold px-2 py-1">Edit</button>
                          <button onClick={() => handleDeleteActivity(act.id)} className="text-rose-600 font-semibold px-2 py-1">Hapus</button>
                        </div>
                      </div>
                      <div className="text-xs space-y-1 pt-2 border-t border-slate-200">
                        <div><strong className="text-emerald-700">4:</strong> {act.r4}</div>
                        <div><strong className="text-sky-700">3:</strong> {act.r3}</div>
                        <div><strong className="text-amber-700">2:</strong> {act.r2}</div>
                        <div><strong className="text-rose-700">1:</strong> {act.r1}</div>
                      </div>
                    </div>
                  ))}
              </div>
            </div>
          </div>
        )}

        {activeTab === 'master' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
              <div className="flex justify-between items-center">
                <h3 className="font-bold text-base">Daftar Murid ({students.length})</h3>
                <button onClick={() => setShowBulkModal(true)} className="text-xs bg-slate-100 hover:bg-slate-200 font-semibold px-3 py-1.5 rounded-lg">
                  + Import Massal
                </button>
              </div>
              <form onSubmit={handleAddStudent} className="flex gap-2">
                <input type="text" required placeholder="Nama murid..." value={newStudentName} onChange={e => setNewStudentName(e.target.value)} className="flex-1 text-xs border border-slate-300 rounded-lg px-3 py-2" />
                <input type="text" placeholder="NIS (opsional)" value={newStudentNis} onChange={e => setNewStudentNis(e.target.value)} className="w-32 text-xs border border-slate-300 rounded-lg px-3 py-2" />
                <button type="submit" className="bg-emerald-600 text-white text-xs font-semibold px-4 py-2 rounded-lg">Tambah</button>
              </form>
              <div className="border border-slate-200 rounded-xl overflow-hidden max-h-[420px] overflow-y-auto">
                <table className="w-full text-xs text-left">
                  <thead className="bg-slate-50 border-b border-slate-200 font-bold">
                    <tr><th className="p-2.5 w-10">No</th><th className="p-2.5">Nama Murid</th><th className="p-2.5">NIS</th><th className="p-2.5 text-right">Aksi</th></tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {students.map((s, i) => (
                      <tr key={s.id}>
                        <td className="p-2.5 text-slate-500">{i + 1}</td>
                        <td className="p-2.5 font-semibold">{s.name}</td>
                        <td className="p-2.5 text-slate-500">{s.nis || '-'}</td>
                        <td className="p-2.5 text-right"><button onClick={() => handleDeleteStudent(s.id)} className="text-rose-600 font-semibold">Hapus</button></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="lg:col-span-5 bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
              <h3 className="font-bold text-base">Kode Pekan Penilaian</h3>
              <div className="bg-slate-50 p-3.5 rounded-xl border border-slate-200 space-y-2">
                <div className="grid grid-cols-3 gap-2">
                  <select value={genSem} onChange={e => setGenSem(e.target.value)} className="text-xs border border-slate-300 rounded-lg px-2 py-2 bg-white">
                    <option value="S1">S1</option>
                    <option value="S2">S2</option>
                  </select>
                  <input type="month" value={genMonth} onChange={e => setGenMonth(e.target.value)} className="col-span-2 text-xs border border-slate-300 rounded-lg px-2 py-2 bg-white" />
                </div>
                <button onClick={handleGenerateWeeks} className="w-full bg-slate-900 text-white text-xs font-semibold py-2 rounded-lg">
                  Generate P1 – P4
                </button>
              </div>
              <div className="border border-slate-200 rounded-xl overflow-hidden max-h-[340px] overflow-y-auto">
                <table className="w-full text-xs text-left">
                  <thead className="bg-slate-50 border-b border-slate-200 font-bold">
                    <tr><th className="p-2.5">Kode Pekan</th><th className="p-2.5 text-right">Hapus</th></tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {weeks.map(w => (
                      <tr key={w.id}>
                        <td className="p-2.5 font-bold">{w.code}</td>
                        <td className="p-2.5 text-right">
                          <button
                            onClick={async () => {
                              await supabase.from('weeks').delete().eq('id', w.id)
                              setWeeks(prev => prev.filter(x => x.id !== w.id))
                            }}
                            className="text-rose-600 font-semibold"
                          >
                            Hapus
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {activeTab === 'input' && (
          <div className="space-y-4">
            <div className="bg-white rounded-2xl border border-slate-200 p-4 flex flex-wrap items-end justify-between gap-4">
              <div className="flex flex-wrap gap-3">
                <div>
                  <label className="block text-xs font-bold mb-1">Kode Pekan</label>
                  <select value={selectedWeek} onChange={e => setSelectedWeek(e.target.value)} className="text-xs sm:text-sm font-semibold border border-slate-300 rounded-xl px-3 py-2">
                    {weeks.map(w => <option key={w.id} value={w.code}>{w.code}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold mb-1">Jalur Kokurikuler</label>
                  <div className="flex bg-slate-100 p-1 rounded-xl gap-1">
                    {['7KAIH', 'LINTAS', 'LAINNYA'].map(j => (
                      <button
                        key={j}
                        onClick={() => setInputJalur(j)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-bold ${inputJalur === j ? 'bg-white text-emerald-700 shadow-xs' : 'text-slate-600'
                          }`}
                      >
                        {j === '7KAIH' ? '7 KAIH' : j === 'LINTAS' ? 'Lintas Mapel' : 'Cara Lainnya'}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button onClick={() => fillAllCurrentJalur(3)} className="text-xs bg-sky-50 text-sky-700 border border-sky-200 font-semibold px-3 py-2 rounded-xl">Isi Semua 3</button>
                <button onClick={() => fillAllCurrentJalur(4)} className="text-xs bg-emerald-50 text-emerald-700 border border-emerald-200 font-semibold px-3 py-2 rounded-xl">Isi Semua 4</button>
                <button
                  onClick={saveWeekScoresToSupabase}
                  disabled={savingScores}
                  className={`text-xs font-bold px-4 py-2 rounded-xl text-white shadow-sm ${unsavedScores ? 'bg-amber-600 hover:bg-amber-700 animate-pulse' : 'bg-emerald-600 hover:bg-emerald-700'
                    }`}
                >
                  {savingScores ? 'Menyimpan...' : unsavedScores ? '💾 Simpan Perubahan' : '💾 Tersimpan di Cloud'}
                </button>
              </div>
            </div>

            {students.length === 0 || weeks.length === 0 ? (
              <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center space-y-3">
                <p className="text-sm font-bold text-slate-800">
                  {students.length === 0 ? 'Daftar murid masih kosong.' : 'Kode pekan belum tersedia.'}
                </p>
                <p className="text-xs text-slate-500">
                  Silakan lengkapi data murid dan pekan penilaian terlebih dahulu di tab Data Master.
                </p>
                <button
                  onClick={() => setActiveTab('master')}
                  className="bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold px-4 py-2 rounded-xl"
                >
                  Buka Data Master
                </button>
              </div>
            ) : currentJalurActivities.length === 0 ? (
              <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center space-y-3">
                <p className="text-sm font-bold text-slate-800">
                  Belum ada kegiatan pada jalur {inputJalur === '7KAIH' ? '7 KAIH' : inputJalur === 'LINTAS' ? 'Lintas Mapel' : 'Cara Lainnya'}.
                </p>
                {inputJalur === '7KAIH' ? (
                  <>
                    <p className="text-xs text-slate-500 max-w-md mx-auto">
                      Klik tombol di bawah untuk langsung mengisi 7 Kebiasaan Anak Indonesia Hebat beserta rubrik penilaiannya.
                    </p>
                    <button
                      onClick={handleSeed7KAIH}
                      disabled={seeding7Kaih}
                      className="bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white text-xs font-bold px-4 py-2.5 rounded-xl"
                    >
                      {seeding7Kaih ? 'Mengisi...' : '✨ Isi Otomatis 7 KAIH Sekarang'}
                    </button>
                  </>
                ) : (
                  <button
                    onClick={() => {
                      setRubrikFilter(inputJalur)
                      setActiveTab('panduan')
                    }}
                    className="bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold px-4 py-2 rounded-xl"
                  >
                    + Tambah Kegiatan di Panduan &amp; Rubrik
                  </button>
                )}
              </div>
            ) : (
              <>
                <div className="flex flex-wrap items-center justify-between gap-2 px-1">
                  <input
                    type="text"
                    placeholder="🔍 Cari nama murid..."
                    value={studentSearch}
                    onChange={e => setStudentSearch(e.target.value)}
                    className="text-xs border border-slate-300 bg-white rounded-xl px-3 py-1.5 w-60"
                  />
                  <div className="text-[11px] text-slate-600 flex flex-wrap gap-2">
                    <span><strong className="text-rose-600">1</strong> Perlu Bimbingan</span>
                    <span>• <strong className="text-amber-600">2</strong> Mulai Berkembang</span>
                    <span>• <strong className="text-sky-600">3</strong> Berkembang Sesuai Harapan</span>
                    <span>• <strong className="text-emerald-600">4</strong> Sangat Berkembang</span>
                  </div>
                </div>
                <div className="bg-white rounded-2xl border border-slate-200 overflow-x-auto">
                  <table className="w-full text-xs text-left border-collapse">
                    <thead className="bg-slate-900 text-white">
                      <tr>
                        <th className="p-3 w-10">No</th>
                        <th className="p-3 min-w-[180px]">Nama Murid</th>
                        {currentJalurActivities.map(a => (
                          <th key={a.id} className="p-3 text-center min-w-[150px]" title={`4: ${a.r4}\n3: ${a.r3}\n2: ${a.r2}\n1: ${a.r1}`}>
                            <div className="font-bold text-emerald-300">{a.name}</div>
                            <div className="text-[10px] font-normal text-slate-300">{a.mapel}</div>
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200">
                      {students
                        .filter(st => !studentSearch.trim() || st.name.toLowerCase().includes(studentSearch.trim().toLowerCase()))
                        .map((st, idx) => {
                          const stSc = (scoresMap[selectedWeek] || {})[st.id] || {}
                          return (
                            <tr key={st.id} className="hover:bg-slate-50">
                              <td className="p-2.5 text-slate-500">{idx + 1}</td>
                              <td className="p-2.5 font-bold">{st.name}</td>
                              {currentJalurActivities.map(a => {
                                const val = stSc[a.id] || 0
                                return (
                                  <td key={a.id} className="p-2 text-center">
                                    <div className="inline-flex gap-1">
                                      {[1, 2, 3, 4].map(n => (
                                        <button
                                          key={n}
                                          onClick={() => toggleScoreLocal(st.id, a.id, n)}
                                          className={`w-7 h-7 rounded-lg font-bold ${val === n
                                            ? n === 4 ? 'bg-emerald-600 text-white' : n === 3 ? 'bg-sky-600 text-white' : n === 2 ? 'bg-amber-500 text-white' : 'bg-rose-600 text-white'
                                            : 'bg-slate-100 text-slate-600'
                                            }`}
                                        >
                                          {n}
                                        </button>
                                      ))}
                                    </div>
                                  </td>
                                )
                              })}
                            </tr>
                          )
                        })}
                    </tbody>
                  </table>
                </div>
              </>
            )}
          </div>
        )}

        {activeTab === 'deskripsi' && (
          <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-5">
            <div className="flex flex-wrap justify-between items-center gap-3 border-b border-slate-100 pb-4">
              <div>
                <h2 className="text-lg font-bold">Pembuat Deskripsi Rapor Kokurikuler Otomatis</h2>
                <p className="text-xs text-slate-500">Tersimpan langsung ke database sekolah Anda.</p>
              </div>
              <button onClick={handleGenerateBatchAll} className="bg-slate-900 text-white text-xs font-bold px-4 py-2 rounded-xl">
                ⚡ Buat Otomatis Semua Murid
              </button>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <div className="lg:col-span-5 space-y-3 bg-slate-50 p-4 rounded-xl border border-slate-200 text-xs">
                <div>
                  <label className="block font-bold mb-1">Pilih Murid</label>
                  <select value={descStudentId} onChange={e => setDescStudentId(e.target.value)} className="w-full border border-slate-300 rounded-xl px-3 py-2 bg-white font-semibold">
                    {students.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
                  </select>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block font-bold mb-1">Periode</label>
                    <select
                      value={descPeriodType}
                      onChange={e => {
                        const t = e.target.value
                        setDescPeriodType(t)
                        setDescPeriodVal(t === 'MONTH' ? (availableMonths[0] || 'ALL') : t === 'SEMESTER' ? (availableSemesters[0] || 'ALL') : 'ALL')
                      }}
                      className="w-full border border-slate-300 rounded-xl px-2.5 py-2 bg-white font-semibold"
                    >
                      <option value="ALL">Semua Pekan</option>
                      <option value="MONTH">Per Bulan</option>
                      <option value="SEMESTER">Per Semester</option>
                    </select>
                  </div>
                  <div>
                    <label className="block font-bold mb-1">Filter</label>
                    <select
                      disabled={descPeriodType === 'ALL'}
                      value={descPeriodVal}
                      onChange={e => setDescPeriodVal(e.target.value)}
                      className="w-full border border-slate-300 rounded-xl px-2.5 py-2 bg-white font-semibold disabled:opacity-50"
                    >
                      {descPeriodType === 'ALL' && <option value="ALL">Semua</option>}
                      {descPeriodType === 'MONTH' && availableMonths.map(m => <option key={m} value={m}>{m}</option>)}
                      {descPeriodType === 'SEMESTER' && availableSemesters.map(s => <option key={s} value={s}>{s}</option>)}
                    </select>
                  </div>
                </div>
                <div>
                  <label className="block font-bold mb-1">Gaya Bahasa</label>
                  <select value={descStyle} onChange={e => setDescStyle(e.target.value)} className="w-full border border-slate-300 rounded-xl px-3 py-2 bg-white font-semibold">
                    <option value="formal">Formal &amp; Standar Rapor</option>
                    <option value="hangat">Hangat &amp; Apresiatif</option>
                    <option value="ringkas">Singkat &amp; Padat (e-Rapor)</option>
                  </select>
                </div>
                <div>
                  <label className="block font-bold mb-1">Catatan Observasi Guru (Opsional)</label>
                  <textarea rows={3} value={descNotes} onChange={e => setDescNotes(e.target.value)} placeholder="Contoh: rajin shalat dhuha, hafalan juz 30 lancar..." className="w-full border border-slate-300 rounded-xl p-2.5 bg-white" />
                </div>
                <button onClick={handleGenerateSingle} className="w-full bg-emerald-600 hover:bg-emerald-700 text-white font-bold py-2.5 rounded-xl">
                  ✨ Susun &amp; Simpan Deskripsi
                </button>
              </div>

              <div className="lg:col-span-7 space-y-3">
                <div className="flex justify-between text-xs font-bold">
                  <span>Narasi Deskripsi Rapor:</span>
                  <span className="text-slate-500">{descOutput.length} karakter</span>
                </div>
                <textarea rows={8} value={descOutput} onChange={e => setDescOutput(e.target.value)} className="w-full text-sm border border-slate-300 rounded-2xl p-4 bg-slate-50 focus:bg-white" />
                <div className="flex justify-between">
                  <button onClick={() => handleSaveSingleDescription()} className="bg-emerald-600 text-white text-xs font-bold px-4 py-2 rounded-xl">
                    💾 Simpan Edit Manual
                  </button>
                  <button
                    onClick={() => { navigator.clipboard.writeText(descOutput); notify('Teks disalin!') }}
                    className="bg-slate-900 text-white text-xs font-semibold px-4 py-2 rounded-xl"
                  >
                    📋 Salin Teks
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {activeTab === 'rekap' && (
          <div className="space-y-5">
            <div className="bg-white rounded-2xl border border-slate-200 p-4 flex flex-wrap items-end justify-between gap-3 no-print">
              <div className="flex gap-3">
                <div>
                  <label className="block text-xs font-bold mb-1">Periode Rekap</label>
                  <select
                    value={rekapType}
                    onChange={e => {
                      const t = e.target.value
                      setRekapType(t)
                      setRekapPeriodVal(t === 'MONTH' ? (availableMonths[0] || 'ALL') : t === 'SEMESTER' ? (availableSemesters[0] || 'ALL') : 'ALL')
                    }}
                    className="text-xs font-semibold border border-slate-300 rounded-xl px-3 py-2"
                  >
                    <option value="ALL">Semua Pekan</option>
                    <option value="MONTH">Per Bulan</option>
                    <option value="SEMESTER">Per Semester</option>
                  </select>
                </div>
                {rekapType !== 'ALL' && (
                  <div>
                    <label className="block text-xs font-bold mb-1">Pilih</label>
                    <select value={rekapPeriodVal} onChange={e => setRekapPeriodVal(e.target.value)} className="text-xs font-semibold border border-slate-300 rounded-xl px-3 py-2">
                      {rekapType === 'MONTH' && availableMonths.map(m => <option key={m} value={m}>{m}</option>)}
                      {rekapType === 'SEMESTER' && availableSemesters.map(s => <option key={s} value={s}>{s}</option>)}
                    </select>
                  </div>
                )}
              </div>
              <button onClick={() => window.print()} className="bg-slate-900 text-white text-xs font-semibold px-4 py-2 rounded-xl">
                🖨️ Cetak / Simpan PDF
              </button>
            </div>

            <div id="print-area" className="bg-white rounded-2xl border border-slate-200 p-6 space-y-6">
              <div className="flex items-center justify-between border-b-2 border-slate-900 pb-4">
                <div className="flex items-center gap-4">
                  {school.logo_url && <img src={school.logo_url} alt="Logo" className="w-16 h-16 object-contain" />}
                  <div>
                    <h2 className="text-lg font-extrabold uppercase">{school.name}</h2>
                    <p className="text-xs text-slate-600">{school.address}</p>
                    <p className="text-xs font-bold text-emerald-700 mt-1">LAPORAN REKAPITULASI &amp; DESKRIPSI ASESMEN KOKURIKULER</p>
                  </div>
                </div>
                <div className="text-right text-xs">
                  <div className="font-bold">Tahun Pelajaran {school.academic_year}</div>
                  <div className="text-slate-500">Periode: {rekapPeriodVal}</div>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-xs border-collapse text-left">
                  <thead className="bg-slate-100 border-y border-slate-300 font-bold">
                    <tr>
                      <th className="p-2">No</th>
                      <th className="p-2">Nama Murid</th>
                      {DIMENSIONS.map(d => <th key={d.id} className="p-2 text-center">{d.label.split(' ')[0]}</th>)}
                      <th className="p-2 text-center bg-slate-200">Rerata</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {students.map((st, idx) => {
                      const avgs = computeStudentDimensionAverages(st.id, rekapWeekCodes, activities, scoresMap)
                      return (
                        <tr key={st.id}>
                          <td className="p-2">{idx + 1}</td>
                          <td className="p-2 font-bold">{st.name}</td>
                          {DIMENSIONS.map(d => (
                            <td key={d.id} className="p-2 text-center">{avgs[d.id] !== null ? avgs[d.id].toFixed(2) : '-'}</td>
                          ))}
                          <td className="p-2 text-center font-extrabold text-emerald-700">{avgs._overall !== null ? avgs._overall.toFixed(2) : '-'}</td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>

              <div className="space-y-3">
                <h3 className="text-sm font-bold">Deskripsi Capaian Kokurikuler</h3>
                {students.map((st, idx) => {
                  const avgs = computeStudentDimensionAverages(st.id, rekapWeekCodes, activities, scoresMap)
                  const saved = descriptionsMap[`${st.id}__${rekapType}__${rekapPeriodVal}`]
                  const narrative = saved?.narrative || buildSmartNarrative(st.name, avgs, 'formal', saved?.teacher_notes || '')
                  return (
                    <div key={st.id} className="border border-slate-200 rounded-xl p-3.5 bg-slate-50/40 break-inside-avoid">
                      <div className="flex justify-between items-center mb-1">
                        <span className="font-bold text-xs">{idx + 1}. {st.name}</span>
                        <button
                          onClick={() => { navigator.clipboard.writeText(narrative); notify('Disalin!') }}
                          className="no-print text-[11px] text-emerald-700 font-semibold border border-emerald-200 bg-white px-2 py-0.5 rounded"
                        >
                          Salin
                        </button>
                      </div>
                      <p className="text-xs text-slate-700 leading-relaxed">{narrative}</p>
                    </div>
                  )
                })}
              </div>

              <div className="grid grid-cols-2 gap-8 pt-8 text-xs text-center">
                <div>
                  <p>Mengetahui,</p>
                  <p className="font-bold">Kepala Sekolah</p>
                  <div className="h-16" />
                  <p className="font-bold underline">{school.principal || '........................................'}</p>
                  {school.principal_nip && <p className="text-[11px] text-slate-500">NIP/NIY. {school.principal_nip}</p>}
                </div>
                <div>
                  <p>{school.city || 'Maros'}, ......................... 2026</p>
                  <p className="font-bold">Wali Kelas / Koordinator</p>
                  <div className="h-16" />
                  <p className="font-bold underline">{school.teacher || '........................................'}</p>
                  {school.teacher_nip && <p className="text-[11px] text-slate-500">NIP/NIY. {school.teacher_nip}</p>}
                </div>
              </div>
            </div>
          </div>
        )}
      </main>

      {showSchoolModal && (
        <SchoolModal school={school} onClose={() => setShowSchoolModal(false)} onSaved={updated => { setSchool(updated); notify('Identitas & logo diperbarui!') }} />
      )}

      {showActModal && (
        <div className="fixed inset-0 bg-slate-900/60 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 space-y-3 text-xs max-h-[90vh] overflow-y-auto">
            <h3 className="text-base font-bold">{actForm.id ? 'Edit Kegiatan' : 'Tambah Kegiatan / Cara Lainnya'}</h3>
            <form onSubmit={handleSaveActivity} className="space-y-3">
              <div>
                <label className="block font-bold mb-1">Jalur</label>
                <select value={actForm.jalur} onChange={e => setActForm(p => ({ ...p, jalur: e.target.value }))} className="w-full border border-slate-300 rounded-lg px-3 py-2">
                  <option value="LAINNYA">Cara Lainnya (Kekhasan Sekolah)</option>
                  <option value="LINTAS">Lintas Disiplin Ilmu</option>
                  <option value="7KAIH">7 KAIH</option>
                </select>
              </div>
              <div>
                <label className="block font-bold mb-1">Nama Kegiatan</label>
                <input type="text" required value={actForm.name} onChange={e => setActForm(p => ({ ...p, name: e.target.value }))} className="w-full border border-slate-300 rounded-lg px-3 py-2" />
              </div>
              <div>
                <label className="block font-bold mb-1">Mapel / Koordinator</label>
                <input type="text" required value={actForm.mapel} onChange={e => setActForm(p => ({ ...p, mapel: e.target.value }))} className="w-full border border-slate-300 rounded-lg px-3 py-2" />
              </div>
              <div>
                <label className="block font-bold mb-1">Dimensi Profil Lulusan</label>
                <div className="grid grid-cols-2 gap-1.5 bg-slate-50 p-2.5 rounded-lg border border-slate-200">
                  {DIMENSIONS.map(d => (
                    <label key={d.id} className="flex items-center gap-1.5">
                      <input
                        type="checkbox"
                        checked={actForm.dimensions.includes(d.id)}
                        onChange={e => {
                          setActForm(p => ({
                            ...p,
                            dimensions: e.target.checked
                              ? [...p.dimensions, d.id]
                              : p.dimensions.filter(x => x !== d.id)
                          }))
                        }}
                      />
                      <span>{d.label}</span>
                    </label>
                  ))}
                </div>
              </div>
              {[4, 3, 2, 1].map(n => (
                <div key={n}>
                  <label className="block font-bold mb-0.5">Indikator Skor {n}</label>
                  <input type="text" required value={actForm[`r${n}`]} onChange={e => setActForm(p => ({ ...p, [`r${n}`]: e.target.value }))} className="w-full border border-slate-300 rounded-lg px-2.5 py-1.5" />
                </div>
              ))}
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setShowActModal(false)} className="px-4 py-2 rounded-lg bg-slate-100 font-semibold">Batal</button>
                <button type="submit" className="px-4 py-2 rounded-lg bg-emerald-600 text-white font-semibold">Simpan</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {showBulkModal && (
        <div className="fixed inset-0 bg-slate-900/60 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 space-y-3 text-xs">
            <h3 className="text-base font-bold">Import Massal Nama Murid</h3>
            <textarea rows={7} value={bulkText} onChange={e => setBulkText(e.target.value)} placeholder="Tempel daftar nama dari Excel (1 nama per baris)..." className="w-full border border-slate-300 rounded-xl p-3" />
            <div className="flex justify-end gap-2">
              <button onClick={() => setShowBulkModal(false)} className="px-4 py-2 rounded-lg bg-slate-100 font-semibold">Batal</button>
              <button onClick={handleBulkImportStudents} className="px-4 py-2 rounded-lg bg-emerald-600 text-white font-semibold">Import</button>
            </div>
          </div>
        </div>
      )}

      {toast && (
        <div className="fixed bottom-5 right-5 bg-slate-900 text-white text-xs font-semibold px-4 py-3 rounded-xl shadow-lg z-50">
          {toast}
        </div>
      )}
    </div>
  )
}