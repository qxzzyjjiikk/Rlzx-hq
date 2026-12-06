# Regenerates icon-set.html: python3 generate.py
def mix(h, t, a):
  h=h.lstrip('#'); t=t.lstrip('#')
  c=[int(h[i:i+2],16) for i in (0,2,4)]; d=[int(t[i:i+2],16) for i in (0,2,4)]
  return '#'+''.join(f'{round(x+(y-x)*a):02x}' for x,y in zip(c,d))
INK='#fff'; SOFT='rgba(255,255,255,.5)'
def G(k, acc):
  def S(d,w=2.2,c=INK): return f'<path d="{d}" fill="none" stroke="{c}" stroke-width="{w}" stroke-linecap="round" stroke-linejoin="round"/>'
  def F(d,c=INK): return f'<path d="{d}" fill="{c}"/>'
  def A(d,w=1.9): return S(d,w,acc)
  def C(x,y,r,c=INK): return f'<circle cx="{x}" cy="{y}" r="{r}" fill="{c}"/>'
  doc='M7.2 2.8h6.2l5.4 5.4v11.6a1.9 1.9 0 0 1-1.9 1.9H7.2a1.9 1.9 0 0 1-1.9-1.9V4.7a1.9 1.9 0 0 1 1.9-1.9z'
  fold='M13.4 2.8v3.8a1.6 1.6 0 0 0 1.6 1.6h3.8z'
  shield='M12 2.6l7.6 3v5.7c0 4.7-3.2 8.6-7.6 10-4.4-1.4-7.6-5.3-7.6-10V5.6z'
  fback='M3 6.6a2.1 2.1 0 0 1 2.1-2.1h3.8c.6 0 1.1.2 1.5.6l1.6 1.6h7a2.1 2.1 0 0 1 2.1 2.1v1H3z'
  ffront='M3 9.6h18v8.3a2.1 2.1 0 0 1-2.1 2.1H5.1A2.1 2.1 0 0 1 3 17.9z'
  return {
  'think': F('M10 2.6c.75 4.8 2.6 6.65 7.4 7.4-4.8.75-6.65 2.6-7.4 7.4-.75-4.8-2.6-6.65-7.4-7.4 4.8-.75 6.65-2.6 7.4-7.4z')+F('M18.3 13.6c.38 2.1.95 2.67 3.05 3.05-2.1.38-2.67.95-3.05 3.05-.38-2.1-.95-2.67-3.05-3.05 2.1-.38 2.67-.95 3.05-3.05z',SOFT)+C(18.6,4.8,1.4,SOFT),
  'plan': F('M7.2 4.3h9.6a2.2 2.2 0 0 1 2.2 2.2v12.8a2.2 2.2 0 0 1-2.2 2.2H7.2A2.2 2.2 0 0 1 5 19.3V6.5a2.2 2.2 0 0 1 2.2-2.2z')+f'<rect x="8.6" y="2.3" width="6.8" height="3.9" rx="1.4" fill="{SOFT}"/>'+A('M8.6 11.4l1.3 1.3 2.2-2.3M13.8 11.6h2M8.6 16.2h7.2',1.7),
  'todo': S('M3.4 6.5l1.9 1.9 3.3-3.6M3.4 13.9l1.9 1.9 3.3-3.6',2.2)+S('M12 6.9h8.6M12 14.3h8.6M12 20.2h8.6',2.3,SOFT)+C(5.6,20.2,1.7,SOFT),
  'question': F('M15.5 6.8c3.2.6 5.5 2.9 5.5 5.7 0 1.6-.7 3-1.9 4.1l.8 2.9-3-1.3c-.7.2-1.5.3-2.3.3',SOFT)+F('M10.2 3.2c4.5 0 8.1 3 8.1 6.8s-3.6 6.8-8.1 6.8c-.9 0-1.8-.1-2.6-.4l-3.9 1.8 1-3.4C3.3 13.5 2.1 11.8 2.1 10c0-3.8 3.6-6.8 8.1-6.8z')+A('M8.4 8.4a1.9 1.9 0 1 1 2.6 1.7c-.5.3-.8.6-.8 1.2v.3',1.8)+C(10.2,13.6,1.05,acc),
  'compact': S('M7.6 3.8l4.4 4.4 4.4-4.4M7.6 20.2l4.4-4.4 4.4 4.4',2.5)+S('M4.2 12h15.6',2.5,SOFT),
  'memory': F('M7.3 2.8h9.4a1.9 1.9 0 0 1 1.9 1.9v16.2l-6.6-4-6.6 4V4.7a1.9 1.9 0 0 1 1.9-1.9z')+F('M12 6.4l1.15 2.35 2.6.38-1.88 1.83.44 2.58L12 12.3l-2.31 1.24.44-2.58-1.88-1.83 2.6-.38z',acc),
  'read': F(doc)+F(fold,SOFT)+A('M8.6 12.2h6.8M8.6 15.8h4.8'),
  'new': F(doc)+F(fold,SOFT)+A('M12 11.2v6.2M8.9 14.3h6.2',2.1),
  'edit': F('M14.9 4.5a2.4 2.4 0 0 1 3.4 0l1.2 1.2a2.4 2.4 0 0 1 0 3.4L9.6 19l-4.5-1.1L14.9 4.5z')+F('M5.1 17.9 9.6 19l-5.4 1.4z',SOFT)+S('M13.4 20.6h6.8',2.2,SOFT)+A('M13.3 6.2l4.5 4.5',1.5),
  'patch': F('M5.6 6.6h1.9v11.6a1.3 1.3 0 0 0 1.3 1.3h8.6v.5a1.9 1.9 0 0 1-1.9 1.9H7.5a1.9 1.9 0 0 1-1.9-1.9z',SOFT)+F('M9.6 2.6h6.4l4.4 4.4v9.1a1.8 1.8 0 0 1-1.8 1.8H9.6a1.8 1.8 0 0 1-1.8-1.8V4.4a1.8 1.8 0 0 1 1.8-1.8z')+A('M14 6.4v4.2M11.9 8.5h4.2M11.9 13.3h4.2',1.7),
  'list': F(fback,SOFT)+F(ffront)+A('M7 13.4h10M7 16.6h6',1.6),
  'glob': F(fback,SOFT)+F(ffront)+f'<circle cx="11.6" cy="14.4" r="2.5" fill="none" stroke="{acc}" stroke-width="1.8"/>'+A('M13.5 16.3l2 2',1.9),
  'image': F('M6.2 4.2h11.6a3.2 3.2 0 0 1 3.2 3.2v9.2a3.2 3.2 0 0 1-3.2 3.2H6.2A3.2 3.2 0 0 1 3 16.6V7.4a3.2 3.2 0 0 1 3.2-3.2z')+F('M5.6 17.6l4.1-4.6 2.9 3 2-1.9 3.8 3.5z',acc)+C(15.6,9,1.6,acc),
  'delete': F('M4.6 5.6h14.8a1.1 1.1 0 0 1 0 2.2H4.6a1.1 1.1 0 0 1 0-2.2zM9.6 3h4.8a1 1 0 0 1 1 1v1.6H8.6V4a1 1 0 0 1 1-1z',SOFT)+F('M6.3 8.6h11.4l-.85 10.6a2 2 0 0 1-2 1.8H9.15a2 2 0 0 1-2-1.8z')+A('M10.2 11.8v5.6M13.8 11.8v5.6',1.7),
  'grep': S('M15.3 15.3l5.1 5.1',3.2,SOFT)+C(10.3,10.3,6.9)+A('M8.9 8.1l-2.2 2.2 2.2 2.2M11.7 8.1l2.2 2.2-2.2 2.2',1.7),
  'exec': S('M7.6 3.8c-1.9 0-2.7.8-2.7 2.5v2.6c0 1.3-.7 2.3-2 3.1 1.3.8 2 1.8 2 3.1v2.6c0 1.7.8 2.5 2.7 2.5M16.4 3.8c1.9 0 2.7.8 2.7 2.5v2.6c0 1.3.7 2.3 2 3.1-1.3.8-2 1.8-2 3.1v2.6c0 1.7-.8 2.5-2.7 2.5',2.1,SOFT)+F('M10 8.5c0-.75.82-1.2 1.46-.8l4.7 3.1a.95.95 0 0 1 0 1.6l-4.7 3.1c-.64.4-1.46-.05-1.46-.8z'),
  'bug': S('M7.1 12.2H3.7M7.1 16.4H4.1M16.9 12.2h3.4M16.9 16.4h3M8.3 8.6 6.4 6.8M15.7 8.6l1.9-1.8',2.1,SOFT)+F('M9 6.6a3 3 0 0 1 6 0v.5H9z',SOFT)+F('M12 8c2.9 0 4.9 2.2 4.9 5.5v1.3c0 3.3-2.1 5.6-4.9 5.6s-4.9-2.3-4.9-5.6v-1.3C7.1 10.2 9.1 8 12 8z')+A('M12 11.4v8.2',1.5),
  'test': F('M10.1 4h3.8v5l5 9.1a2 2 0 0 1-1.75 3H6.85a2 2 0 0 1-1.75-3l5-9.1z')+S('M8.6 3.4h6.8',2.3,SOFT)+F('M7 14.2h10l1.9 3.9a2 2 0 0 1-1.75 3H6.85a2 2 0 0 1-1.75-3z',acc)+C(10.6,17.3,1.1,SOFT)+C(13.6,15.9,.85,SOFT),
  'package': F('M12 2.6l8.4 4.5-8.4 4.6-8.4-4.6z',SOFT)+F('M3.6 8.4l7.7 4.2v9.2l-7.1-3.8a1.2 1.2 0 0 1-.6-1z')+F('M20.4 8.4l-7.7 4.2v9.2l7.1-3.8a1.2 1.2 0 0 0 .6-1z','rgba(255,255,255,.82)')+F('M7.4 4.5l8.3 4.6-1.9 1-8.3-4.6z',acc),
  'git': S('M6.6 7.9v8.2',2.4,SOFT)+S('M17.4 10c0 3.7-2.8 4.4-5.5 4.8-2.9.4-5.3 1-5.3 3.6',2.4,SOFT)+C(6.6,5.4,2.5)+C(6.6,18.6,2.5)+C(17.4,7.5,2.5),
  'commit': S('M2.6 12h4.6M16.8 12h4.6',2.7,SOFT)+C(12,12,5)+C(12,12,2,acc),
  'shell': S('M5.4 7.2l4.8 4.8-4.8 4.8',2.8)+S('M12.6 17.2h6.2',2.8,SOFT),
  'bg': F('M8.6 3.2h9.4A3 3 0 0 1 21 6.2v7.6a3 3 0 0 1-3 3h-.4V9.8a3.4 3.4 0 0 0-3.4-3.4H5.6v-.2a3 3 0 0 1 3-3z',SOFT)+F('M5.9 7.6h8.6a3 3 0 0 1 3 3v7.2a3 3 0 0 1-3 3H5.9a3 3 0 0 1-3-3v-7.2a3 3 0 0 1 3-3z')+A('M6.3 11.8l2.3 2.2-2.3 2.2M10.4 16.6h3.4',1.8),
  'server': F('M6 3.3h12a2.4 2.4 0 0 1 2.4 2.4v3.1A2.4 2.4 0 0 1 18 11.2H6a2.4 2.4 0 0 1-2.4-2.4V5.7A2.4 2.4 0 0 1 6 3.3z')+F('M6 12.8h12a2.4 2.4 0 0 1 2.4 2.4v3.1a2.4 2.4 0 0 1-2.4 2.4H6a2.4 2.4 0 0 1-2.4-2.4v-3.1A2.4 2.4 0 0 1 6 12.8z',SOFT)+C(7.5,7.25,1.2,acc)+C(7.5,16.75,1.2,acc)+A('M11 7.25h5.6M11 16.75h5.6',1.7),
  'stop': f'<circle cx="12" cy="12" r="8.8" fill="none" stroke="{SOFT}" stroke-width="2"/>'+'<rect x="8.1" y="8.1" width="7.8" height="7.8" rx="2" fill="#fff"/>',
  'web': S('M12 3.4c-4 4.6-4 12.6 0 17.2M12 3.4c4 4.6 4 12.6 0 17.2M3.8 12h16.4',1.9,SOFT)+f'<circle cx="12" cy="12" r="8.6" fill="none" stroke="#fff" stroke-width="2.2"/>',
  'fetch': S('M14 10a4.2 4.2 0 0 0-5.9 0l-3 3a4.2 4.2 0 0 0 5.9 5.9l1-1',2.6,SOFT)+S('M10 14a4.2 4.2 0 0 0 5.9 0l3-3a4.2 4.2 0 0 0-5.9-5.9l-1 1',2.6),
  'api': F('M6.6 9.6a5.6 5.6 0 0 1 10.7-1.5 4.2 4.2 0 0 1 .6 8.4',SOFT)+F('M7.4 19.4h10.6a4.3 4.3 0 0 0 .4-8.6 6.2 6.2 0 0 0-11.9 1 4.3 4.3 0 0 0 .9 7.6z')+A('M9.8 14.4 12 12.2l2.2 2.2M12 12.2v4.9',1.9),
  'download': S('M4.6 14.6v3.2a2.2 2.2 0 0 0 2.2 2.2h10.4a2.2 2.2 0 0 0 2.2-2.2v-3.2',2.6,SOFT)+S('M12 3.4v10.4M7.6 9.6l4.4 4.4 4.4-4.4',2.7),
  'mcp': S('M8.7 2.8v4.2M15.3 2.8v4.2',2.5,SOFT)+S('M12 17v4.4',2.5,SOFT)+F('M6.4 7h11.2a.9.9 0 0 1 .9.9v2.7a6.5 6.5 0 0 1-13 0V7.9a.9.9 0 0 1 .9-.9z')+C(12,11.4,1.5,acc),
  'agent': S('M12 3.8v3.4',2.1,SOFT)+C(12,3.4,1.6,SOFT)+S('M1.9 12.4v3.2M22.1 12.4v3.2',2.1,SOFT)+F('M8.6 7.3h6.8a4.7 4.7 0 0 1 4.7 4.7v3a4.7 4.7 0 0 1-4.7 4.7H8.6A4.7 4.7 0 0 1 3.9 15v-3a4.7 4.7 0 0 1 4.7-4.7z')+C(9.3,13.3,1.5,acc)+C(14.7,13.3,1.5,acc),
  'skill': F('M13.7 2.2L4.9 13.5h6.3l-1.1 8.3 9-11.6h-6.4z')+F('M19.4 2.6c.25 1.4.6 1.75 2 2-1.4.25-1.75.6-2 2-.25-1.4-.6-1.75-2-2 1.4-.25 1.75-.6 2-2z',SOFT),
  'permission': F(shield)+C(12,10.2,1.9,acc)+A('M12 11.6v3.8',2.1),
  'verify': F(shield)+A('M8.4 12l2.5 2.5 4.8-5',2.2),
  'shrink': S('M12 2.8v5.4M9.3 5.5 12 8.2l2.7-2.7M12 21.2v-5.4M9.3 18.5 12 15.8l2.7 2.7',2.3)+S('M4 12h16',2.6,SOFT),
  'loop': S('M4.4 11a7.6 7.6 0 0 1 13.3-5.1M19.6 13a7.6 7.6 0 0 1-13.3 5.1',2.5)+S('M17.9 2.4v3.9H14M6.1 21.6v-3.9H10',2.5)+C(12,12,1.8,SOFT),
  'done': C(12,12,9,SOFT)+S('M7.6 12.4l3 3 5.8-6.2',2.8),
  'error': C(12,12,9,SOFT)+S('M8.8 8.8l6.4 6.4M15.2 8.8l-6.4 6.4',2.8),
  'warn': F('M10.25 4.3a2 2 0 0 1 3.5 0l7.2 12.5a2 2 0 0 1-1.75 3H4.8a2 2 0 0 1-1.75-3z')+A('M12 9.2v4.6',2.3)+C(12,16.6,1.25,acc),
  'wait': S('M6.4 3h11.2M6.4 21h11.2',2.5)+F('M8 4.2h8v2.2c0 2-1.4 3.5-3.2 4.9L12 12l-.8-.7C9.4 9.9 8 8.4 8 6.4z',SOFT)+F('M12 13.6c1.6 1.2 3.2 2.5 3.8 4.2.3.8-.3 1.6-1.1 1.6H9.3c-.8 0-1.4-.8-1.1-1.6.6-1.7 2.2-3 3.8-4.2z'),
  'retry': S('M19.4 12.6a7.5 7.5 0 1 1-2.3-6.2',2.6)+F('M20.6 3.2v5.1a.7.7 0 0 1-.7.7h-5.1z'),
  'cancel': f'<circle cx="12" cy="12" r="8.8" fill="none" stroke="{SOFT}" stroke-width="2"/>'+S('M9 9l6 6M15 9l-6 6',2.6),
  }[k]
CATS=[
 ('คิดและวางแผน',[('think','คิด','#a78bfa','#e879f9'),('plan','วางแผน','#c4b5fd','#8b5cf6'),('todo','รายการงาน','#5eead4','#06b6d4'),('question','ถามผู้ใช้','#93c5fd','#6366f1'),('compact','ย่อบริบท','#d8b4fe','#a855f7'),('memory','จำไว้','#f0abfc','#d946ef')]),
 ('ไฟล์',[('read','อ่านไฟล์','#818cf8','#6366f1'),('new','สร้างไฟล์','#fdba74','#fb7185'),('edit','แก้ไฟล์','#fb923c','#f43f5e'),('patch','แก้หลายไฟล์','#fda4af','#e11d48'),('list','ดูโฟลเดอร์','#fcd34d','#f59e0b'),('glob','หาไฟล์','#fde68a','#eab308'),('image','ดูรูปภาพ','#86efac','#16a34a'),('delete','ลบไฟล์','#fda4af','#9f1239')]),
 ('โค้ด',[('grep','ค้นในโค้ด','#a5b4fc','#8b5cf6'),('exec','รันโค้ด','#67e8f9','#8b5cf6'),('bug','ตรวจข้อผิดพลาด','#fdba74','#ea580c'),('test','รันทดสอบ','#6ee7b7','#0d9488'),('package','ติดตั้งแพ็กเกจ','#fcd34d','#d97706'),('git','Git / แบรนช์','#fdba74','#c2410c'),('commit','คอมมิต','#fb923c','#b45309')]),
 ('เทอร์มินัล',[('shell','รันคำสั่ง','#34d399','#14b8a6'),('bg','งานเบื้องหลัง','#6ee7b7','#0f766e'),('server','เซิร์ฟเวอร์','#94a3b8','#475569'),('stop','หยุดงาน','#cbd5e1','#64748b')]),
 ('เว็บและเชื่อมต่อ',[('web','ค้นเว็บ','#38bdf8','#3b82f6'),('fetch','เปิดเว็บ','#22d3ee','#0ea5e9'),('api','เรียก API','#7dd3fc','#6366f1'),('download','ดาวน์โหลด','#60a5fa','#1d4ed8'),('mcp','MCP','#facc15','#f59e0b')]),
 ('ผู้ช่วยและ RLZX',[('agent','เอเจนต์ย่อย','#f0abfc','#c084fc'),('skill','สกิล','#f472b6','#fb7185'),('permission','ขออนุญาต','#fde047','#f97316'),('verify','RLZX ตรวจผล','#4ade80','#0ea5e9'),('shrink','RLZX ย่อเอาต์พุต','#c4b5fd','#38bdf8'),('loop','RLZX กันวนซ้ำ','#fbbf24','#f472b6')]),
 ('สถานะ',[('done','สำเร็จ','#4ade80','#10b981'),('error','ผิดพลาด','#fb7185','#e11d48'),('warn','คำเตือน','#fcd34d','#f59e0b'),('wait','รอ','#cbd5e1','#94a3b8'),('retry','ลองใหม่','#93c5fd','#3b82f6'),('cancel','ยกเลิก','#d4d4d8','#71717a')]),
]
def tile(k,c1,c2,size=46):
  d1=mix(mix(c1,c2,.35),'#000000',.12); d2=mix(c2,'#000000',.30)
  acc=mix(d2,'#000000',.10)
  g=round(size*0.62); r=round(size*.3)
  return (f'<span class="tl" style="width:{size}px;height:{size}px;border-radius:{r}px;background:linear-gradient(155deg,{d1} 0%,{d2} 100%);'
          f'box-shadow:0 6px 14px -6px {c2}88, inset 0 1px 0 rgba(255,255,255,.3), inset 0 0 0 1px rgba(255,255,255,.08), inset 0 -3px 6px rgba(0,0,0,.18)">'
          f'<svg width="{g}" height="{g}" viewBox="0 0 24 24">{G(k,acc)}</svg></span>')
n=sum(len(i) for _,i in CATS)
body=''.join(f'<h4>{cat} <span>{len(items)}</span></h4><div class="grid">'+''.join(f'<div class="cell">{tile(k,a,b)}<span>{name}</span></div>' for k,name,a,b in items)+'</div>' for cat,items in CATS)
hero_keys=['think','edit','shell','web','agent','test','package','verify']
allc={k:(a,b) for _,it in CATS for k,_,a,b in it}
hero=''.join(tile(k,*allc[k],size=66) for k in hero_keys)
html=f'''<!DOCTYPE html><html lang="th"><head><meta charset="utf-8"><style>
body {{ margin:0; padding:24px; background:#0b0b0b; color:#eee; font-family:-apple-system,"Inter","Noto Sans Thai",system-ui,sans-serif }}
.card {{ width:760px; background:#161414; border:1px solid #262222; border-radius:32px; padding:26px 26px 18px }}
h3 {{ margin:0 0 4px; font-size:21px }} p {{ margin:0 0 6px; color:#9d9693; font-size:14px }}
.hero {{ display:flex; justify-content:space-between; margin:22px 4px 6px }}
h4 {{ margin:22px 0 14px; font-size:14px; color:#cfc8c5; font-weight:600; border-top:1px solid #262222; padding-top:16px }} h4 span {{ color:#7a7370; font-weight:400; margin-left:4px }}
.grid {{ display:grid; grid-template-columns:repeat(8,1fr); gap:16px 6px }}
.cell {{ display:flex; flex-direction:column; align-items:center; gap:8px; font-size:11.5px; color:#bdb5b2; text-align:center; line-height:1.3 }}
.tl {{ display:grid; place-items:center; flex:none; position:relative; overflow:hidden }}
.tl::after {{ content:""; position:absolute; inset:0; background:linear-gradient(180deg,rgba(255,255,255,.2),rgba(255,255,255,0) 50%) }}
.tl svg {{ position:relative; z-index:1; filter:drop-shadow(0 1.2px 1.6px rgba(0,0,0,.28)) }}
</style></head><body><div class="card"><h3>B1 เข้ม · ไอคอนวาดใหม่ {n} ตัว</h3><p>สองระดับ: ส่วนหลักขาวทึบ ส่วนรองขาวโปร่ง รายละเอียดเจาะเป็นสีกล่อง</p><div class="hero">{hero}</div>{body}</div></body></html>'''
open('icon-set.html','w').write(html)
print(n)
