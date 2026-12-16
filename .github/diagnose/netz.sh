#!/usr/bin/env bash
# DNS (auch DNSSEC) und TLS-Zertifikat von außen
D=hofladenliste.de
echo "== NS bei der .de-Registry"; dig +norec +noall +authority NS $D @a.nic.de | head -5
echo "== DS bei der .de-Registry (leer = kein DNSSEC, dann kann DNSSEC auch nicht kaputt sein)"; dig +norec +noall +answer +authority DS $D @a.nic.de | head -6
for R in 8.8.8.8 1.1.1.1 9.9.9.9; do
  echo "== Resolver $R"; dig +dnssec +noall +comments +answer A $D @$R | grep -E 'status:|flags:|IN\s+A' | head -6
  dig +short AAAA $D @$R | head -3; dig +short A www.$D @$R | head -3
done
echo "== CAA"; dig +short CAA $D @8.8.8.8
echo "== TXT"; dig +short TXT $D @8.8.8.8 | sed -E 's/(google-site-verification=).{6}.*/\1…(vorhanden)"/'
echo "== Zertifikat"
for H in $D www.$D; do
  echo | openssl s_client -connect $H:443 -servername $H 2>/dev/null | openssl x509 -noout -subject -issuer -dates -ext subjectAltName 2>/dev/null | tr '\n' ' '; echo
  echo | openssl s_client -connect $H:443 -servername $H 2>&1 | grep -E 'Verify return code|Protocol  *:|TLSv' | head -3
done
echo "== HTTP-Versionen"
for V in --http1.1 --http2; do curl -s -o /dev/null -w "$V %{http_code} %{http_version} %{time_starttransfer}s\n" $V -A 'HofladenlisteLiveCheck/1.0 (Diagnose)' https://$D/bayern/; done
curl -s -o /dev/null -w "http/3-Angebot: %header{alt-svc}\n" -A 'HofladenlisteLiveCheck/1.0 (Diagnose)' https://$D/robots.txt
