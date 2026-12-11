import { useState } from 'react'
import { supabase } from '../lib/supabase'

export default function AuthScreen() {
    const [isRegister, setIsRegister] = useState(false)
    const [email, setEmail] = useState('')
    const [password, setPassword] = useState('')
    const [schoolName, setSchoolName] = useState('')
    const [fullName, setFullName] = useState('')
    const [loading, setLoading] = useState(false)
    const [errorMsg, setErrorMsg] = useState('')

    async function handleSubmit(e) {
        e.preventDefault()
        setLoading(true)
        setErrorMsg('')

        if (isRegister) {
            const { error } = await supabase.auth.signUp({
                email,
                password,
                options: {
                    data: {
                        school_name: schoolName.trim() || 'SD NEGERI / SWASTA',
                        full_name: fullName.trim() || email
                    }
                }
            })
            if (error) setErrorMsg(error.message)
        } else {
            const { error } = await supabase.auth.signInWithPassword({ email, password })
            if (error) setErrorMsg('Email atau kata sandi salah.')
        }
        setLoading(false)
    }

    return (
        <div className="min-h-screen bg-slate-900 flex items-center justify-center p-4">
            <div className="bg-white rounded-2xl max-w-md w-full p-7 shadow-2xl space-y-5">
                <div className="text-center space-y-1">
                    <div className="w-12 h-12 rounded-xl bg-emerald-600 text-white font-extrabold text-lg flex items-center justify-center mx-auto shadow">
                        AK
                    </div>
                    <h1 className="text-xl font-extrabold text-slate-900 pt-2">Asesmen Kokurikuler SD</h1>
                    <p className="text-xs text-slate-500">Permendikdasmen No. 13 Tahun 2025 • Cloud Multi-Sekolah</p>
                </div>

                {errorMsg && (
                    <div className="bg-rose-50 border border-rose-200 text-rose-700 text-xs p-3 rounded-xl font-medium">
                        {errorMsg}
                    </div>
                )}

                <form onSubmit={handleSubmit} className="space-y-3 text-xs">
                    {isRegister && (
                        <>
                            <div>
                                <label className="block font-bold text-slate-700 mb-1">Nama Satuan Pendidikan / Sekolah</label>
                                <input
                                    type="text"
                                    required
                                    placeholder="Contoh: SDIT Qurratu A'yun"
                                    value={schoolName}
                                    onChange={e => setSchoolName(e.target.value)}
                                    className="w-full border border-slate-300 rounded-xl px-3.5 py-2.5 focus:ring-2 focus:ring-emerald-500"
                                />
                            </div>
                            <div>
                                <label className="block font-bold text-slate-700 mb-1">Nama Guru / Operator</label>
                                <input
                                    type="text"
                                    required
                                    placeholder="Nama lengkap Anda"
                                    value={fullName}
                                    onChange={e => setFullName(e.target.value)}
                                    className="w-full border border-slate-300 rounded-xl px-3.5 py-2.5 focus:ring-2 focus:ring-emerald-500"
                                />
                            </div>
                        </>
                    )}

                    <div>
                        <label className="block font-bold text-slate-700 mb-1">Email</label>
                        <input
                            type="email"
                            required
                            placeholder="operator@sekolah.sch.id"
                            value={email}
                            onChange={e => setEmail(e.target.value)}
                            className="w-full border border-slate-300 rounded-xl px-3.5 py-2.5 focus:ring-2 focus:ring-emerald-500"
                        />
                    </div>

                    <div>
                        <label className="block font-bold text-slate-700 mb-1">Kata Sandi</label>
                        <input
                            type="password"
                            required
                            minLength={6}
                            placeholder="Minimal 6 karakter"
                            value={password}
                            onChange={e => setPassword(e.target.value)}
                            className="w-full border border-slate-300 rounded-xl px-3.5 py-2.5 focus:ring-2 focus:ring-emerald-500"
                        />
                    </div>

                    <button
                        type="submit"
                        disabled={loading}
                        className="w-full bg-emerald-600 hover:bg-emerald-700 text-white font-bold py-2.5 rounded-xl shadow transition disabled:opacity-50"
                    >
                        {loading ? 'Memproses...' : isRegister ? 'Daftarkan Sekolah & Masuk' : 'Masuk ke Aplikasi'}
                    </button>
                </form>

                <div className="text-center text-xs text-slate-600 pt-2 border-t border-slate-100">
                    {isRegister ? 'Sudah punya akun sekolah?' : 'Sekolah baru ingin menggunakan aplikasi?'}{' '}
                    <button
                        type="button"
                        onClick={() => { setIsRegister(!isRegister); setErrorMsg('') }}
                        className="text-emerald-700 font-bold hover:underline"
                    >
                        {isRegister ? 'Masuk di sini' : 'Daftar Gratis'}
                    </button>
                </div>
            </div>
        </div>
    )
}