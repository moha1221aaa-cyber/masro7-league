# الدمج والنشر (بعد «ادمجه وانشره» بس)

```bash
cd /home/user/masro7-league && B=claude/<فرع الجلسة>
git fetch -q origin main $B && git checkout -q main && git merge -q --ff-only origin/main \
 && git merge --no-edit origin/$B && git push -q origin main && git checkout -q $B
# لو firestore.rules تغيّرت: القواعد أول
gh api -X POST repos/moha1221aaa-cyber/Feekaro-Web-Studio/actions/workflows/league-rules.yml/dispatches -f ref=main -f 'inputs[mode]=deploy'
# الموقع
gh api -X POST repos/moha1221aaa-cyber/Feekaro-Web-Studio/actions/workflows/league.yml/dispatches -f ref=main
sleep 8; id=$(gh api 'repos/moha1221aaa-cyber/Feekaro-Web-Studio/actions/workflows/league.yml/runs?per_page=1' --jq '.workflow_runs[0].id')
for i in $(seq 1 40); do s=$(gh api repos/moha1221aaa-cyber/Feekaro-Web-Studio/actions/runs/$id --jq '"\(.status) \(.conclusion)"'); [[ $s == completed* ]] && break; sleep 15; done; echo $s
```

## الفحص الحي
league.yml يحط ?v=<commit> لروابط js و css، فاقرا الرابط من الصفحة:
```bash
v=$(curl -s https://masro7-league.pages.dev/ | grep -o 'segments.js?v=[a-z0-9]*' | head -1)
curl -s "https://masro7-league.pages.dev/js/broadcast/$v" | grep -o '<شي من التعديل>'
curl -s https://masro7-league.pages.dev/sw.js | grep -o 'masro7-shell-v[0-9]*'
```
وقل لمحمد يسكّر التطبيق من قائمة التطبيقات المفتوحة ويفتحه (ومرة ثانية لو للحين القديم).

- ملفات الـ workflow (league.yml) تتعدّل مباشرة على main في Feekaro-Web-Studio.
- لا تشغّل فحوصات تصرف حصة (Firestore، ElevenLabs) بدون حاجة: محمد حريص على الحدود.
