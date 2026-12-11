export const DIMENSIONS = [
    { id: 'Keimanan', label: 'Keimanan & Ketakwaan', phrase: 'melaksanakan ibadah, berakhlak mulia, dan menunjukkan rasa syukur', hex: '7C3AED', lightHex: 'EDE9FE' },
    { id: 'Kewargaan', label: 'Kewargaan', phrase: 'bersikap disiplin, tertib, menghargai sesama, dan peduli lingkungan sosial', hex: '2563EB', lightHex: 'DBEAFE' },
    { id: 'Kemandirian', label: 'Kemandirian', phrase: 'mengatur kebiasaan belajar dan tanggung jawab pribadi secara mandiri', hex: '059669', lightHex: 'D1FAE5' },
    { id: 'Kesehatan', label: 'Kesehatan', phrase: 'menjaga kebugaran jasmani, pola makan sehat, dan waktu istirahat', hex: 'D97706', lightHex: 'FEF3C7' },
    { id: 'NalarKritis', label: 'Penalaran Kritis', phrase: 'mengamati persoalan, mengajukan pertanyaan, dan menyimpulkan solusi sederhana', hex: 'DC2626', lightHex: 'FEE2E2' },
    { id: 'Kreativitas', label: 'Kreativitas', phrase: 'menghasilkan gagasan dan karya nyata yang bermanfaat', hex: 'DB2777', lightHex: 'FCE7F3' },
    { id: 'Kolaborasi', label: 'Kolaborasi', phrase: 'bekerja sama secara aktif dan berbagi peran dalam kelompok', hex: '0891B2', lightHex: 'CFFAFE' },
    { id: 'Komunikasi', label: 'Komunikasi', phrase: 'menyampaikan gagasan dan hasil karya secara santun dan percaya diri', hex: '4F46E5', lightHex: 'E0E7FF' }
]

export function computeStudentDimensionAverages(studentId, targetWeeks, activities, scoresMap) {
    const dimBuckets = {}
    DIMENSIONS.forEach(d => (dimBuckets[d.id] = []))

    targetWeeks.forEach(w => {
        const stScores = (scoresMap[w] || {})[studentId] || {}
        Object.entries(stScores).forEach(([actId, score]) => {
            const act = activities.find(a => a.id === actId)
            if (!act || !score) return
            act.dimensions.forEach(dId => {
                if (dimBuckets[dId]) dimBuckets[dId].push(Number(score))
            })
        })
    })

    const result = {}
    let totalSum = 0
    let totalCount = 0
    DIMENSIONS.forEach(d => {
        const arr = dimBuckets[d.id]
        if (arr.length > 0) {
            const avg = arr.reduce((a, b) => a + b, 0) / arr.length
            result[d.id] = avg
            totalSum += avg
            totalCount++
        } else {
            result[d.id] = null
        }
    })
    result._overall = totalCount > 0 ? totalSum / totalCount : null
    return result
}

export function buildSmartNarrative(studentName, dimAvgs, style = 'formal', extraNotes = '') {
    const validDims = DIMENSIONS
        .map(d => ({ ...d, score: dimAvgs[d.id] }))
        .filter(d => d.score !== null)
        .sort((a, b) => b.score - a.score)

    const cleanNote = (extraNotes || '').trim()

    if (validDims.length === 0 && !cleanNote) {
        return `Ananda ${studentName} belum memiliki catatan penilaian kokurikuler pada periode ini.`
    }

    if (validDims.length === 0 && cleanNote) {
        const formattedNote = cleanNote.charAt(0).toLowerCase() + cleanNote.slice(1).replace(/\.$/, '')
        if (style === 'hangat') {
            return `Alhamdulillah, selama mengikuti kegiatan kokurikuler, Ananda ${studentName} menunjukkan perkembangan positif dengan ${formattedNote}. Terus pertahankan semangat kebaikan ini ya, Nak!`
        }
        return `Dalam pelaksanaan kegiatan kokurikuler, Ananda ${studentName} menunjukkan perkembangan karakter yang baik, khususnya ${formattedNote}.`
    }

    const strong = validDims.filter(d => d.score >= 3.0)
    const developing = validDims.filter(d => d.score < 3.0)

    let strongText = ''
    if (strong.length > 0) {
        const top = strong.slice(0, 3)
        const phrases = top.map(d => `${d.phrase} (Dimensi ${d.label})`)
        const joined = phrases.length === 1
            ? phrases[0]
            : phrases.slice(0, -1).join(', ') + ' serta ' + phrases[phrases.length - 1]
        const levelWord = top[0].score >= 3.5 ? 'sangat berkembang dan konsisten' : 'berkembang sesuai harapan'
        strongText = style === 'hangat'
            ? `Alhamdulillah, Ananda ${studentName} menunjukkan capaian yang ${levelWord} dalam ${joined}.`
            : `Dalam kegiatan kokurikuler, Ananda ${studentName} menunjukkan capaian yang ${levelWord} dalam ${joined}.`
    } else {
        strongText = `Dalam kegiatan kokurikuler, Ananda ${studentName} mulai menunjukkan pembiasaan positif dalam berbagai aktivitas pembinaan karakter.`
    }

    let noteText = ''
    if (cleanNote) {
        const formattedNote = cleanNote.charAt(0).toLowerCase() + cleanNote.slice(1).replace(/\.$/, '')
        noteText = ` Secara khusus, guru mencatat bahwa Ananda ${formattedNote}.`
    }

    let devText = ''
    if (developing.length > 0) {
        const low = developing.slice(-2)
        const lowPhrases = low.map(d => `${d.phrase} (Dimensi ${d.label})`)
        const joinedLow = lowPhrases.join(' serta ')
        devText = style === 'hangat'
            ? ` Dengan pendampingan hangat dari guru dan orang tua di rumah, Ananda diharapkan semakin percaya diri dalam ${joinedLow}.`
            : ` Ananda masih memerlukan pendampingan dan pembiasaan berkelanjutan agar semakin konsisten dalam ${joinedLow}.`
    } else if (!cleanNote) {
        devText = style === 'hangat'
            ? ` Semoga semangat kebaikan dan keteladanan Ananda terus terjaga di sekolah maupun di rumah.`
            : ` Capaian positif ini diharapkan terus dipertahankan dan ditingkatkan pada periode berikutnya.`
    }

    if (style === 'ringkas') {
        const topLabels = validDims.slice(0, 2).map(d => d.label).join(' & ')
        const lowLabel = developing.length > 0 ? `; perlu penguatan pada ${developing[developing.length - 1].label}.` : '.'
        const noteShort = cleanNote ? ` Catatan: ${cleanNote.replace(/\.$/, '')}.` : ''
        return `Ananda ${studentName} berkembang baik pada dimensi ${topLabels}${lowLabel}${noteShort}`
    }

    return `${strongText}${noteText}${devText}`
}