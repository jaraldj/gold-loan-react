import { money, fmtDate, num } from './interest'

// Opens a print window with a receipt for a pledge or a closing/redeem slip.
export function printReceipt({ shop, loan, state, type }) {
  const isClose = type === 'close'
  const title = isClose ? 'GOLD RELEASE / CLOSING RECEIPT' : 'GOLD PLEDGE RECEIPT'

  const itemsRows = (loan.items || [])
    .map(
      (it) => `<tr>
        <td>${esc(it.desc)}</td>
        <td style="text-align:center">${esc(it.purity)}K</td>
        <td style="text-align:right">${num(it.netWt)} g</td>
        <td style="text-align:right">${money(it.value)}</td>
      </tr>`
    )
    .join('')

  const closingRows = isClose
    ? `<tr><td>Principal outstanding</td><td class="r">${money(state.principalOutstanding)}</td></tr>
       <tr><td>Interest (${state.days} days)</td><td class="r">${money(state.interestDue)}</td></tr>
       <tr class="grand"><td>TOTAL PAID</td><td class="r">${money(state.totalDue)}</td></tr>`
    : `<tr><td>Gold value</td><td class="r">${money(loan.grossValue)}</td></tr>
       <tr class="grand"><td>LOAN DISBURSED</td><td class="r">${money(loan.principal)}</td></tr>
       <tr><td>Interest rate</td><td class="r">${num(loan.interestRate)}% / month</td></tr>`

  const html = `<!doctype html><html><head><meta charset="utf-8"><title>${title} ${loan.no}</title>
  <style>
    *{font-family:'Segoe UI',Arial,sans-serif;box-sizing:border-box}
    body{margin:0;padding:24px;color:#1c2b24}
    .slip{max-width:520px;margin:0 auto;border:2px solid #14532d;border-radius:10px;overflow:hidden}
    .hd{background:#14532d;color:#fff;padding:16px 20px;text-align:center}
    .hd .shop{font-size:20px;font-weight:700;font-family:Georgia,serif}
    .hd .meta{font-size:12px;color:#bcd6c4;margin-top:3px}
    .ttl{background:#b8860b;color:#221a04;text-align:center;padding:7px;font-weight:700;font-size:13px;letter-spacing:.05em}
    .bd{padding:18px 20px}
    .rowline{display:flex;justify-content:space-between;font-size:13px;padding:4px 0}
    .rowline .k{color:#6d6a60}
    table{width:100%;border-collapse:collapse;margin:10px 0;font-size:13px}
    th,td{padding:7px 8px;border-bottom:1px solid #e7e2d6}
    th{background:#f3ead4;text-align:left;font-size:11px;text-transform:uppercase}
    td.r,th.r{text-align:right}
    .sum td{border:none;padding:5px 8px}
    .sum{margin-top:8px;border-top:2px solid #14532d}
    .grand td{font-weight:700;font-size:15px;color:#14532d;border-top:1px solid #e7e2d6}
    .sign{display:flex;justify-content:space-between;margin-top:34px;font-size:12px;color:#6d6a60}
    .sign div{border-top:1px solid #999;padding-top:5px;width:44%;text-align:center}
    .foot{text-align:center;font-size:11px;color:#6d6a60;margin-top:14px}
    @media print{body{padding:0}.slip{border:none}}
  </style></head><body>
  <div class="slip">
    <div class="hd"><div class="shop">${esc(shop.name)}</div>
      <div class="meta">${esc(shop.address)} · ${esc(shop.phone)}${shop.license ? ' · Lic: ' + esc(shop.license) : ''}</div></div>
    <div class="ttl">${title}</div>
    <div class="bd">
      <div class="rowline"><span class="k">Receipt No</span><b>${loan.no}</b></div>
      <div class="rowline"><span class="k">${isClose ? 'Closed on' : 'Pledge date'}</span><b>${fmtDate(isClose ? state.asOf : loan.loanDate)}</b></div>
      <div class="rowline"><span class="k">Customer</span><b>${esc(loan.customer.name)}</b></div>
      <div class="rowline"><span class="k">Phone</span><b>${esc(loan.customer.phone)}</b></div>
      ${loan.customer.idProof ? `<div class="rowline"><span class="k">ID Proof</span><b>${esc(loan.customer.idProof)}</b></div>` : ''}
      <table><thead><tr><th>Gold item</th><th style="text-align:center">Purity</th><th class="r">Net wt</th><th class="r">Value</th></tr></thead>
        <tbody>${itemsRows}</tbody></table>
      <table class="sum"><tbody>${closingRows}</tbody></table>
      <div class="sign"><div>Customer Signature</div><div>Authorised Signatory</div></div>
      <div class="foot">This is a computer-generated receipt. Please retain for your records.</div>
    </div>
  </div>
  <script>window.onload=function(){window.print()}</script>
  </body></html>`

  const w = window.open('', '_blank', 'width=640,height=800')
  if (!w) {
    alert('Please allow pop-ups to print the receipt.')
    return
  }
  w.document.write(html)
  w.document.close()
}

function esc(s) {
  return String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]))
}
