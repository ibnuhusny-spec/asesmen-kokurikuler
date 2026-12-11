import ExcelJS from 'exceljs'
import { DIMENSIONS, computeStudentDimensionAverages, buildSmartNarrative } from './constants'

function getScoreStyleColors(val) {
    const num = Number(val)
    if (!num || isNaN(num)) return null
    if (num >= 3.5) return { bg: 'FFD1FAE5', fg: 'FF065F46' }
    if (num >= 2.5) return { bg: 'FFE0F2FE', fg: 'FF075985' }
    if (num >= 1.5) return { bg: 'FFFEF3C7', fg: 'FF92400E' }
    return { bg: 'FFFEE2E2', fg: 'FF991B1B' }
}

function applyThinBorder(cell, colorHex = 'FFCBD5E1') {
    cell.border = {
        top: { style: 'thin', color: { argb: colorHex } },
        left: { style: 'thin', color: { argb: colorHex } },
        bottom: { style: 'thin', color: { argb: colorHex } },
        right: { style: 'thin', color: { argb: colorHex } }
    }
}

function buildSchoolBanner(ws, school, totalCols, titleText, bannerBgHex = 'FF064E3B') {
    const lastColLetter = ws.getColumn(totalCols).letter
    ws.mergeCells(`A1:${lastColLetter}1`)
    const c1 = ws.getCell('A1')
    c1.value = (school?.name || 'SATUAN PENDIDIKAN').toUpperCase()
    c1.font = { name: 'Calibri', size: 15, bold: true, color: { argb: 'FFFFFFFF' } }
    c1.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: bannerBgHex } }
    c1.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 }
    ws.getRow(1).height = 28

    ws.mergeCells(`A2:${lastColLetter}2`)
    const c2 = ws.getCell('A2')
    c2.value = `${titleText}  |  Tahun Pelajaran ${school?.academic_year || '2025/2026'}  |  ${school?.address || ''}`
    c2.font = { name: 'Calibri', size: 10, italic: true, color: { argb: 'FFD1FAE5' } }
    c2.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF0F172A' } }
    c2.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 }
    ws.getRow(2).height = 20
    ws.getRow(3).height = 8
}

export async function exportFullColourExcel({ school, students, activities, weeks, scoresMap, descriptionsMap }) {
    const wb = new ExcelJS.Workbook()
    wb.creator = 'Sistem Asesmen Kokurikuler SD'

    const wsInput = wb.addWorksheet('INPUT_DATA', { views: [{ state: 'frozen', xSplit: 3, ySplit: 5 }] })
    const totalCols1 = 3 + activities.length + 1
    buildSchoolBanner(wsInput, school, totalCols1, 'DATA INPUT PENILAIAN KOKURIKULER MINGGUAN', 'FF065F46')

    const rowGroup1 = wsInput.getRow(4)
    rowGroup1.height = 22
    wsInput.mergeCells('A4:C4')
    wsInput.getCell('A4').value = 'IDENTITAS PEKAN & MURID'
    wsInput.getCell('A4').fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1E293B' } }
    wsInput.getCell('A4').font = { name: 'Calibri', size: 10, bold: true, color: { argb: 'FFFFFFFF' } }
    wsInput.getCell('A4').alignment = { vertical: 'middle', horizontal: 'center' }

    activities.forEach((act, i) => {
        const cell = rowGroup1.getCell(4 + i)
        const info = act.jalur === '7KAIH'
            ? { label: '7 KAIH', bg: 'FF059669' }
            : act.jalur === 'LINTAS'
                ? { label: 'LINTAS MAPEL', bg: 'FF0284C7' }
                : { label: 'CARA LAINNYA', bg: 'FFD97706' }
        cell.value = info.label
        cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: info.bg } }
        cell.font = { name: 'Calibri', size: 9, bold: true, color: { argb: 'FFFFFFFF' } }
        cell.alignment = { vertical: 'middle', horizontal: 'center' }
        applyThinBorder(cell, 'FFFFFFFF')
    })

    const rowHead1 = wsInput.getRow(5)
    rowHead1.height = 34
        ;['NO', 'KODE PEKAN', 'NAMA MURID'].forEach((h, idx) => {
            const c = rowHead1.getCell(idx + 1)
            c.value = h
            c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF334155' } }
            c.font = { name: 'Calibri', size: 10, bold: true, color: { argb: 'FFFFFFFF' } }
            c.alignment = { vertical: 'middle', horizontal: 'center' }
            applyThinBorder(c, 'FFFFFFFF')
        })

    activities.forEach((act, i) => {
        const c = rowHead1.getCell(4 + i)
        c.value = `${act.name}\n(${act.mapel})`
        const bgSub = act.jalur === '7KAIH' ? 'FF047857' : act.jalur === 'LINTAS' ? 'FF0369A1' : 'FFB45309'
        c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: bgSub } }
        c.font = { name: 'Calibri', size: 9, bold: true, color: { argb: 'FFFFFFFF' } }
        c.alignment = { vertical: 'middle', horizontal: 'center', wrapText: true }
        applyThinBorder(c, 'FFFFFFFF')
    })

    const hAvg1 = rowHead1.getCell(totalCols1)
    hAvg1.value = 'RERATA PEKAN'
    hAvg1.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF3730A3' } }
    hAvg1.font = { name: 'Calibri', size: 9, bold: true, color: { argb: 'FFFFFFFF' } }
    hAvg1.alignment = { vertical: 'middle', horizontal: 'center', wrapText: true }
    applyThinBorder(hAvg1, 'FFFFFFFF')

    let rIdx1 = 6
    let seq1 = 1
    weeks.forEach(w => {
        students.forEach(st => {
            const stScores = (scoresMap[w.code] || {})[st.id] || {}
            if (Object.keys(stScores).length === 0) return

            const row = wsInput.getRow(rIdx1++)
            row.height = 22
            const zebra = seq1 % 2 === 0 ? 'FFF8FAFC' : 'FFFFFFFF'

            const cNo = row.getCell(1)
            cNo.value = seq1++
            cNo.alignment = { vertical: 'middle', horizontal: 'center' }
            applyThinBorder(cNo)

            const cWeek = row.getCell(2)
            cWeek.value = w.code
            cWeek.alignment = { vertical: 'middle', horizontal: 'center' }
            cWeek.font = { bold: true }
            applyThinBorder(cWeek)

            const cName = row.getCell(3)
            cName.value = st.name
            cName.font = { bold: true }
            applyThinBorder(cName)

            let sum = 0
            let cnt = 0
            activities.forEach((act, i) => {
                const val = stScores[act.id] || null
                const cell = row.getCell(4 + i)
                cell.alignment = { vertical: 'middle', horizontal: 'center' }
                if (val) {
                    sum += Number(val)
                    cnt++
                    cell.value = Number(val)
                    const sc = getScoreStyleColors(val)
                    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: sc.bg } }
                    cell.font = { bold: true, color: { argb: sc.fg } }
                } else {
                    cell.value = '-'
                    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: zebra } }
                }
                applyThinBorder(cell)
            })

            const cAvg = row.getCell(totalCols1)
            cAvg.alignment = { vertical: 'middle', horizontal: 'center' }
            if (cnt > 0) {
                const avg = Number((sum / cnt).toFixed(2))
                cAvg.value = avg
                cAvg.numFmt = '0.00'
                const sc = getScoreStyleColors(avg)
                cAvg.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: sc.bg } }
                cAvg.font = { bold: true, color: { argb: sc.fg } }
            }
            applyThinBorder(cAvg)
        })
    })

    wsInput.getColumn(1).width = 6
    wsInput.getColumn(2).width = 16
    wsInput.getColumn(3).width = 28
    for (let c = 4; c <= totalCols1; c++) wsInput.getColumn(c).width = 18

    const wsRekap = wb.addWorksheet('REKAP_DAN_DESKRIPSI', { views: [{ state: 'frozen', xSplit: 2, ySplit: 5 }] })
    const totalCols2 = 2 + DIMENSIONS.length + 2
    buildSchoolBanner(wsRekap, school, totalCols2, 'REKAPITULASI 8 DIMENSI PROFIL LULUSAN & DESKRIPSI RAPOR', 'FF1E3A8A')

    const rHead2 = wsRekap.getRow(5)
    rHead2.height = 32
        ;['NO', 'NAMA MURID'].forEach((h, i) => {
            const c = rHead2.getCell(i + 1)
            c.value = h
            c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF334155' } }
            c.font = { bold: true, color: { argb: 'FFFFFFFF' } }
            c.alignment = { vertical: 'middle', horizontal: 'center' }
            applyThinBorder(c, 'FFFFFFFF')
        })

    DIMENSIONS.forEach((d, idx) => {
        const c = rHead2.getCell(3 + idx)
        c.value = d.label.toUpperCase()
        c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF' + d.hex } }
        c.font = { size: 9, bold: true, color: { argb: 'FFFFFFFF' } }
        c.alignment = { vertical: 'middle', horizontal: 'center', wrapText: true }
        applyThinBorder(c, 'FFFFFFFF')
    })

    const hAvg2 = rHead2.getCell(11)
    hAvg2.value = 'RERATA AKHIR'
    hAvg2.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF065F46' } }
    hAvg2.font = { size: 9, bold: true, color: { argb: 'FFFFFFFF' } }
    hAvg2.alignment = { vertical: 'middle', horizontal: 'center', wrapText: true }
    applyThinBorder(hAvg2, 'FFFFFFFF')

    const hDesc2 = rHead2.getCell(12)
    hDesc2.value = 'DESKRIPSI CAPAIAN KOKURIKULER (SIAP SALIN KE E-RAPOR)'
    hDesc2.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF0F766E' } }
    hDesc2.font = { size: 10, bold: true, color: { argb: 'FFFFFFFF' } }
    hDesc2.alignment = { vertical: 'middle', horizontal: 'center' }
    applyThinBorder(hDesc2, 'FFFFFFFF')

    const weekCodes = weeks.map(w => w.code)
    students.forEach((st, idx) => {
        const row = wsRekap.getRow(6 + idx)
        const avgs = computeStudentDimensionAverages(st.id, weekCodes, activities, scoresMap)
        const saved = descriptionsMap[`${st.id}__ALL__ALL`]
        const desc = saved?.narrative || buildSmartNarrative(st.name, avgs, 'formal', saved?.teacher_notes || '')
        row.height = Math.max(36, Math.ceil(desc.length / 72) * 15)

        const cNo = row.getCell(1)
        cNo.value = idx + 1
        cNo.alignment = { vertical: 'middle', horizontal: 'center' }
        applyThinBorder(cNo)

        const cName = row.getCell(2)
        cName.value = st.name
        cName.font = { bold: true }
        cName.alignment = { vertical: 'middle', horizontal: 'left', wrapText: true }
        applyThinBorder(cName)

        DIMENSIONS.forEach((d, dIdx) => {
            const val = avgs[d.id]
            const cell = row.getCell(3 + dIdx)
            cell.alignment = { vertical: 'middle', horizontal: 'center' }
            if (val !== null) {
                cell.value = Number(val.toFixed(2))
                cell.numFmt = '0.00'
                cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF' + d.lightHex } }
                cell.font = { bold: true, color: { argb: 'FF' + d.hex } }
            } else {
                cell.value = '-'
            }
            applyThinBorder(cell)
        })

        const cOv = row.getCell(11)
        cOv.alignment = { vertical: 'middle', horizontal: 'center' }
        if (avgs._overall !== null) {
            const ov = Number(avgs._overall.toFixed(2))
            cOv.value = ov
            cOv.numFmt = '0.00'
            const sc = getScoreStyleColors(ov)
            cOv.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: sc.bg } }
            cOv.font = { bold: true, color: { argb: sc.fg } }
        } else {
            cOv.value = '-'
        }
        applyThinBorder(cOv)

        const cDesc = row.getCell(12)
        cDesc.value = desc
        cDesc.alignment = { vertical: 'middle', horizontal: 'left', wrapText: true }
        cDesc.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: idx % 2 === 1 ? 'FFF0FDF4' : 'FFFFFFFF' } }
        applyThinBorder(cDesc)
    })

    wsRekap.getColumn(1).width = 6
    wsRekap.getColumn(2).width = 28
    for (let c = 3; c <= 11; c++) wsRekap.getColumn(c).width = 14
    wsRekap.getColumn(12).width = 68

    const buffer = await wb.xlsx.writeBuffer()
    const blob = new Blob([buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    const safeSchool = (school?.name || 'Sekolah').replace(/[^a-zA-Z0-9]/g, '_')
    a.href = url
    a.download = `Asesmen_Kokurikuler_${safeSchool}_FullColour.xlsx`
    a.click()
    URL.revokeObjectURL(url)
}