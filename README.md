# LerenGO ELITE

## Windows पर चलाएँ

Node.js 24 या नया संस्करण चाहिए। सभी फॉन्ट और Three.js फाइलें साथ हैं। ZIP को पहले Extract All करें। **Start LerenGO.cmd** खोलें और ब्राउज़र में [होमपेज](http://127.0.0.1:4181/) देखें। अगर प्रीव्यू पहले से चल रहा है तो सीधे लिंक खोलें। मैनुअल कमांड `npm start` है। सर्वर चलने तक टर्मिनल खुला रखें। HTML पर सीधे डबल क्लिक करने से API काम नहीं करेगी।

## टीम कैसे बदलें

1. [Admin](http://127.0.0.1:4181/admin) में सिंगल एडमिन का पासवर्ड डालें। पहले लोकल रन पर इसी फ़ोल्डर में बनी `private/local-admin.txt` फ़ाइल का पासवर्ड इस्तेमाल करें। इसे साझा न करें।
2. **Members → Edit** में नाम, पद, डोमेन, परिचय, PNG/JPEG फोटो (अधिकतम 10 MB), वैकल्पिक WhatsApp, अवॉर्ड, स्टार रेटिंग और पोर्टफोलियो बदलें। फोटो खाली हो तो नाम के अक्षर दिखाई देंगे। नई प्रोफ़ाइल के लिए **Add record** चुनें।
3. डमी कार्ड पर **Sample** चालू रखें। असली प्रोफ़ाइल के लिए अनुमति लेकर **Profile consent** चुनें, **Sample** हटाएँ, **Visible** चुनें और **Save** दबाएँ। होमपेज पर पहले चार दिखाई देने वाले सदस्य आते हैं। सभी के लिए Our Team खोलें। कार्ड छिपाने के लिए Visible हटाएँ।
4. **Settings** में आधिकारिक ईमेल, निजता संपर्क, सोशल लिंक, आवेदन की तारीख और डेटा रखने की स्वीकृत अवधि भरें। **Applications open** से आवेदन चालू या बंद करें। तारीख केवल प्रदर्शन के लिए है। स्थिति मैनुअली बदलें।
5. **Opportunities** में आधिकारिक लिंक दें। Featured चुनने से कार्ड होम पर दिखेगा। तारीख, फीस, पात्रता और स्थिति की पुष्टि करें। उदाहरणों से पंजीकरण बंद है।
6. **News**, **Projects** और **Achievements** में मंजूर सामग्री जोड़ें। परिणाम के लिए प्रमाण लिंक और Verified अनिवार्य हैं। Participation केवल आंतरिक रिकॉर्ड है।
7. **Applications / Enquiries → Review** में स्थिति और नोट सेव करें। सबमिशन का उत्तर वेबसाइट पर मिलता है। ईमेल अपने आप नहीं जाता। केवल admin आवेदन JSON में एक्सपोर्ट या रिकॉर्ड स्थायी रूप से हटा सकता है।
8. डेटा `private/elite.sqlite` में रहता है। ZIP में निजी डेटा या पुराना पासवर्ड नहीं है। नया लोकल डेटाबेस उदाहरणों से शुरू होगा। बदलाव के बाद बैकअप लें।

## Vercel deployment

Push the complete repository, including public/, api/, application.mjs, build.mjs, seed.mjs, package files and vercel.json. Use the repository root. The build copies only the public assets to dist. Do not upload the old ZIP archives as the source.

Connect a dedicated private Blob store in Production with OIDC (BLOB_STORE_ID) and set ADMIN_PASSWORD as a sensitive Production variable. Redeploy after configuration changes. A fresh deployment contains the default domains and no local credentials, applications, team profiles or sample listings. Publish approved content and enable applications in Settings. Preview deployments without credentials support only the public default pages.

The function uses temporary SQLite files for individual requests and stores the complete database snapshot in the private store at data/elite-v1.sqlite. Writes use ETags and bounded retries. Live sessions and rate counters are saved with the snapshot. Use the storage dashboard to arrange separate encrypted backups. Local npm run backup does not access Vercel. Monitor traffic, usage limits and snapshot size. Move to managed SQL before heavy traffic or large image collections. Avoid connecting unrelated deployments to the same store.

## Single-host deployment and maintenance

- Run `npm test` with Node 24+. Tests allocate loopback ports and isolated directories under test-data. Install the development tools with `npm ci --prefix qa`, then run `npm run lint` and `npm run test:browser` with Chrome installed (or set BROWSER=msedge). The single-host app needs public/, application.mjs, package.json, seed.mjs and server.mjs. No compilation step. Keep qa/ and test-data/ off the public host. Run `npm run backup` to create a SQLite snapshot in the data directory. Schedule it daily, encrypt and copy backups off-host. Test restores on a separate stopped instance using a clean data directory with a snapshot named elite.sqlite. Keep private files outside the web root.
- Use one Node.js 24+ process on a persistent host. No runtime npm install is required. Run from the project root. Set NODE_ENV=production, SITE_URL to the full HTTPS origin without a trailing slash, PORT to the internal port and DATA_DIR to a private persistent directory on encrypted storage. Use a secret manager for a strong unique ADMIN_PASSWORD of at least 16 characters. Only one administrator is supported. Employee accounts are issued in the dashboard. Restart to rotate secrets and invalidate sessions.
- Bind an HTTPS reverse proxy on the same host to the public domain and forward to 127.0.0.1 on PORT. Overwrite X-Real-IP with the client IP, enforce HTTPS, enable compression, request limits, security monitoring and MFA at the access gateway for /admin, /api/login and management endpoints. Preserve Origin and cookies. Block direct access to private data and backups. Never publish the repository as a static directory.
- Production starts with domains only. The admin can explicitly enable visible Sample records under Settings → Show sample cards. This never enables registration for fictional events. The separate Applications open switch controls genuine team applications. Configure Settings and add approved content first. The local preview enables sample forms. Review policy wording, privacy and retention, event rules, links, contact details, consent and content approvals before launch. Test public forms over HTTPS. Restrict exports, schedule retention reviews and document incident contacts. Analytics, outbound email, managed backups, external MFA and third-party sign-in are not bundled.
- Sessions last one hour. Logging in as a different account replaces the active session in that browser. Migrate from single-host SQLite before scaling horizontally. Review audit records in Admin. Monitor uptime, patch dependencies, review access and rotate credentials regularly.
- Source files include server.mjs for HTTP and SQLite, seed.mjs for local examples, public/schema.js for shared fields, public/app.js for pages, public/portal.js for editing, public/intro.js for WebGL, and public/style.css for appearance. The supplied emblem is rendered as a depth relief with particles over an original generated mountain background. Three.js, Manrope and Space Mono licenses are in public/.


## 3D experience

होम पर स्क्रॉल करें। सामान्य ऊँचाई वाली स्क्रीन पर हर सेक्शन के कार्ड स्क्रॉल से बदलते हैं। मॉडल को दाएँ-बाएँ खींचें या 360° दबाएँ। कार्ड बदलने के लिए स्वाइप करें या तीर दबाएँ। कार्ड के नीचे 360° बटन उस कार्ड को घुमाता है। View all पूरी सूची खोलता है। कम ऊँचाई और reduced motion में तीर का उपयोग करें। WebGL उपलब्ध न होने पर स्थिर लोगो और HTML कार्ड दिखेंगे।

Three.js models and materials live in public/sculptures.js. public/experience.js handles the shared viewport, particle field, scroll progression and accessible HTML galleries. public/experience.css sets presentation and mobile breakpoints. Version filenames in index.html and app.js when changing cached assets.


## Employee ID और मेंबर लॉगिन

Admin ID `admin` है। लाइव और लोकल एडमिन पासवर्ड अलग रखें। नए व्यक्ति के लिए **Employees → Create member login** में नाम, पद और डोमेन दें। Employee ID खाली रहने पर अपने आप बनेगी। **Generate login → Copy login details** से केवल उसी व्यक्ति की जानकारी निजी रूप से दें। मौजूदा प्रोफ़ाइल या आवेदन के लिए नीचे का Issue ID विकल्प चुनें। प्रोफ़ाइल का पद बदलने से एडमिन अधिकार नहीं मिलते।

1. /admin पर लॉगिन करें। Applications या Enquiries में Review से रिकॉर्ड देखें। नोट और स्थिति सेव करने के बाद Issue ID चुनें। असली Members रिकॉर्ड से भी ID दे सकते हैं। Sample को पहले असली जानकारी से बदलें।
2. अपनी ID लिखें या फ़ील्ड खाली छोड़ें। Issue Employee ID से आवेदन Selected होगा और निजी प्रोफ़ाइल बनेगी। क्वेरी के लिए शुरुआती डोमेन पहला उपलब्ध डोमेन है। Members में सही पद और डोमेन सेट करें। एक ही व्यक्ति की कई एंट्री हों तो एक बार ही ID जारी करें।
3. अस्थायी पासवर्ड केवल एक बार दिखाई देता है। इसे सही सदस्य तक निजी तौर पर पहुँचाएँ। यह 24 घंटे तक मान्य है। ऑटो ईमेल नहीं भेजा जाता।
4. /member पर Employee ID और अस्थायी पासवर्ड डालें। वर्तमान पासवर्ड दोबारा और नया पासवर्ड दो बार लिखें। मेंबर अपना नाम, बायो, फोटो, WhatsApp, अवॉर्ड, पोर्टफोलियो और प्रकाशन की सहमति बदल सकता है। एक ही ब्राउज़र में खाता बदलने से पुराना सत्र समाप्त होगा।
5. प्रोफ़ाइल सेव करने पर वह निजी हो जाती है। एडमिन Members में सहमति की पुष्टि कर Visible चुनकर सेव करे। Employees → Manage से लॉगिन बंद करें, पुनः खोलें या पासवर्ड रीसेट करें। लॉगिन बंद करने से सार्वजनिक कार्ड नहीं हटता। उसे अलग से छिपाएँ। प्रोफ़ाइल हटाने पर उसका लॉगिन भी हट जाता है।
6. Pages में मुख्य टेक्स्ट और Policies, Domains में डोमेन, Settings में संपर्क और आवेदन की स्थिति बदलें। लेआउट, ग्राफिक्स, फॉर्म के फ़ील्ड और 3D मॉडल सोर्स फाइलों से बदलते हैं।
7. लोकल लिंक सिर्फ इस कंप्यूटर पर चलता है। दूर से मेंबर लॉगिन के लिए HTTPS होस्टिंग और अपना डोमेन लगाएँ। एडमिन पासवर्ड और private फ़ोल्डर किसी के साथ साझा न करें।
