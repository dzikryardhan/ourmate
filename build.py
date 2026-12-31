from pathlib import Path
import json
import re
root=Path(__file__).resolve().parent
content=root/'content'
template=(content/'template.html').read_text(encoding='utf-8')
dictionary=dict(line.split('|',1) for line in (content/'en.tsv').read_text(encoding='utf-8').splitlines() if line)
pattern=re.compile('|'.join(map(re.escape, sorted(dictionary,key=len,reverse=True))))
paths=['Bahasa Inggris umum','Percakapan sehari-hari','Akademik','Karier','TOEFL ITP','TOEFL iBT','IELTS']
groups=[]
for line in (content/'skills.tsv').read_text(encoding='utf-8').splitlines():
    if line.startswith('#'):
        groups.append([])
    elif line:
        groups[-1].append(line.split('|'))
assert len(groups)==7 and all(len(g)==10 for g in groups)
for lang in ['id','en']:
    en=lang=='en'
    page=pattern.sub(lambda m:dictionary[m[0]],template) if en else template
    page=page.replace('<html lang="id">',f'<html lang="{lang}">')
    if en:page=page.replace("toLocaleDateString('id-ID'","toLocaleDateString('en-US'")
    rows=[]
    for group in groups:
        lessons=[]
        for title,name,example,id_note,en_note,question,wrong1,wrong2 in group:
            match=re.search(r'\[([^\]]+)\]',question)
            right=match[1]
            note=en_note if en else id_note
            lessons.append([name if en else title,example,note,question.replace(match[0],'_____'), '|'.join([right,wrong1,wrong2]),note])
        rows.append(lessons)
    code='const extraSkills='+json.dumps(rows,ensure_ascii=False)+';\nObject.values(tracks).forEach((lessons,index)=>lessons.push(...extraSkills[index]));'
    page=page.replace('const phrases=',code+'\nconst phrases=')
    page=page.replace("Object.hasOwn(tracks,state.path)?state.path:Object.keys(tracks)[0]", "Object.keys(tracks)[Math.max(0,canonicalPaths.indexOf(state.path))]")
    page=page.replace('const day=','const canonicalPaths='+json.dumps(paths)+';\nconst day=')
    page=page.replace("await save('path',v)", "await save('path',canonicalPaths[Object.keys(tracks).indexOf(v)])")
    if en:
        errors={'Permintaan tidak valid.': 'Invalid request.', 'Teks terlalu panjang.': 'This text is too long.', 'Coba lagi satu jam lagi.': 'Please try again in an hour.', 'Periksa email dan kata sandi (minimal 8 karakter).': 'Check your email and password (at least 8 characters).', 'Isi namamu.': 'Enter your name.', 'Email sudah terdaftar.': 'This email is already registered.', 'Email atau kata sandi salah.': 'Incorrect email or password.', 'Masuk dulu untuk menggunakan fitur ini.': 'Sign in to use this feature.', 'Pesan kosong atau batas pesan tercapai.': 'Your message is empty or the message limit has been reached.', 'Input kosong atau batas latihan tercapai.': 'Enter some text or try again after the practice limit resets.', 'Batas panggilan tercapai.': 'The call limit has been reached.', 'Undangan berakhir.': 'This invitation has expired.', 'Layanan belum dapat merespons. Coba lagi.': 'The service is unavailable. Please try again.'}
        page=page.replace("throw Error(j.error||","throw Error(("+json.dumps(errors)+")[j.error]||j.error||")
    out=root/'public'/('index-en.html' if en else 'index.html')
    out.write_text(page, encoding='utf-8')
