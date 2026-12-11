import { useState } from 'react'
import { supabase } from '../lib/supabase'

export default function SchoolModal({ school, onClose, onSaved }) {
    const [form, setForm] = useState({
        name: school?.name || '',
        address: school?.address || '',
        academic_year: school?.academic_year || '2025/2026',
        city: school?.city || '',
        principal: school?.principal || '',
        principal_nip: school?.principal_nip || '',
        teacher: school?.teacher || '',
        teacher_nip: school?.teacher_nip || '',
        logo_url: school?.logo_url || ''
    })
    const [saving, setSaving] = useState(false)

    function handleLogoUpload(e) {
        const file = e.target.files[0]
        if (!file) return
        const reader = new FileReader()
        reader.onload = ev => {
            const img = new Image()
            img.onload = () => {
                const canvas = document.createElement('canvas')
                const maxDim = 260
                let { width: w, height: h } = img
                if (w > maxDim || h > maxDim) {
                    if (w > h) { h = Math.round((h * maxDim) / w); w = maxDim }
                    else { w = Math.round((w * maxDim) / h); h = maxDim }
                }
                canvas.width = w
                canvas.height = h
                canvas.getContext('2d').drawImage(img, 0, 0, w, h)
                setForm(prev => ({ ...prev, logo_url: canvas.toDataURL('image/png') }))
            }
            img.src = ev.target.result
        }
        reader.readAsDataURL(file)
    }

    async function handleSave(e) {
        e.preventDefault()
        setSaving(true)
        const { data, error } = await supabase
            .from('schools')
            .update(form)
            .eq('id', school.id)
            .select()
            .single()

        setSaving(false)
        if (!error && data) {
            onSaved(data)
            onClose()
        } else {
            alert('Gagal menyimpan identitas sekolah.')
        }
    }

    return (
        <div className="fixed inset-0 bg-slate-900/60 flex items-center justify-center z-50 p-4">
            <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-2xl space-y-4 max-h-[90vh] overflow-y-auto">
                <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                    <h3 className="text-base font-bold text-slate-900">Identitas &amp; Logo Satuan Pendidikan</h3>
                    <button onClick={onClose} className="text-slate-400 hover:text-slate-700 font-bold text-lg">&times;</button>
                </div>

                <form onSubmit={handleSave} className="space-y-3 text-xs">
                    <div className="bg-slate-50 border border-slate-200 rounded-xl p-3.5 flex items-center gap-4">
                        <div className="w-16 h-16 rounded-xl bg-white border border-slate-300 flex items-center justify-center overflow-hidden shrink-0">
                            {form.logo_url ? (
                                <img src={form.logo_url} alt="Logo" className="w-full h-full object-contain p-1" />
                            ) : (
                                <span className="text-[11px] text-slate-400 font-semibold">Tanpa Logo</span>
                            )}
                        </div>
                        <div className="space-y-1.5 flex-1">
                            <label className="block font-bold text-slate-800">Logo Sekolah (PNG / JPG)</label>
                            <div className="flex gap-2">
                                <label className="bg-indigo-600 hover:bg-indigo-700 text-white font-semibold px-3 py-1.5 rounded-lg cursor-pointer">
                                    Pilih Gambar
                                    <input type="file" accept="image/*" className="hidden" onChange={handleLogoUpload} />
                                </label>
                                {form.logo_url && (
                                    <button
                                        type="button"
                                        onClick={() => setForm(p => ({ ...p, logo_url: '' }))}
                                        className="bg-rose-50 text-rose-700 border border-rose-200 font-semibold px-2.5 py-1.5 rounded-lg"
                                    >
                                        Hapus
                                    </button>
                                )}
                            </div>
                        </div>
                    </div>

                    <div>
                        <label className="block font-bold text-slate-700 mb-1">Nama Sekolah</label>
                        <input type="text" required value={form.name} onChange={e => setForm(p => ({ ...p, name: e.target.value }))} className="w-full border border-slate-300 rounded-lg px-3 py-2" />
                    </div>
                    <div>
                        <label className="block font-bold text-slate-700 mb-1">Alamat Sekolah</label>
                        <input type="text" value={form.address} onChange={e => setForm(p => ({ ...p, address: e.target.value }))} className="w-full border border-slate-300 rounded-lg px-3 py-2" />
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                        <div>
                            <label className="block font-bold text-slate-700 mb-1">Tahun Pelajaran</label>
                            <input type="text" value={form.academic_year} onChange={e => setForm(p => ({ ...p, academic_year: e.target.value }))} className="w-full border border-slate-300 rounded-lg px-3 py-2" />
                        </div>
                        <div>
                            <label className="block font-bold text-slate-700 mb-1">Kota / Kabupaten</label>
                            <input type="text" value={form.city} onChange={e => setForm(p => ({ ...p, city: e.target.value }))} className="w-full border border-slate-300 rounded-lg px-3 py-2" />
                        </div>
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                        <div>
                            <label className="block font-bold text-slate-700 mb-1">Nama Kepala Sekolah</label>
                            <input type="text" value={form.principal} onChange={e => setForm(p => ({ ...p, principal: e.target.value }))} className="w-full border border-slate-300 rounded-lg px-3 py-2" />
                        </div>
                        <div>
                            <label className="block font-bold text-slate-700 mb-1">NIP / NIY Kepala Sekolah</label>
                            <input type="text" value={form.principal_nip} onChange={e => setForm(p => ({ ...p, principal_nip: e.target.value }))} className="w-full border border-slate-300 rounded-lg px-3 py-2" />
                        </div>
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                        <div>
                            <label className="block font-bold text-slate-700 mb-1">Nama Wali Kelas</label>
                            <input type="text" value={form.teacher} onChange={e => setForm(p => ({ ...p, teacher: e.target.value }))} className="w-full border border-slate-300 rounded-lg px-3 py-2" />
                        </div>
                        <div>
                            <label className="block font-bold text-slate-700 mb-1">NIP / NIY Wali Kelas</label>
                            <input type="text" value={form.teacher_nip} onChange={e => setForm(p => ({ ...p, teacher_nip: e.target.value }))} className="w-full border border-slate-300 rounded-lg px-3 py-2" />
                        </div>
                    </div>

                    <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
                        <button type="button" onClick={onClose} className="px-4 py-2 rounded-lg bg-slate-100 text-slate-700 font-semibold">Batal</button>
                        <button type="submit" disabled={saving} className="px-4 py-2 rounded-lg bg-emerald-600 text-white font-semibold hover:bg-emerald-700">
                            {saving ? 'Menyimpan...' : 'Simpan Pengaturan'}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    )
}