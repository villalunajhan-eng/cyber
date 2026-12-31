const translations = new Map(Object.entries({
  'Student': 'Mag-aaral',
  'CYBERWISE CHALLENGE': 'HAMON NG CYBERWISE',
  'Rise Up Quiz': 'Maging',
  'Champion': 'Kampeon sa Pagsusulit',
  'Climb ranks, sharpen your instincts, and become a champion.': 'Umakyat sa ranggo, hasain ang iyong kaalaman, at maging kampeon.',
  'Popular Game': 'Sikat na Laro',
  'See all': 'Tingnan lahat',
  'CYBER SAFETY': 'KALIGTASAN SA CYBER',
  'Quick Quiz': 'Mabilisang Pagsusulit',
  'Practice spotting scams and make safer choices with a quick cyber-safety quiz.': 'Magsanay kumilala ng mga scam at gumawa ng mas ligtas na pasya sa isang mabilisang pagsusulit.',
  'Quizzes coming soon': 'Malapit nang magkaroon ng mga pagsusulit',
  'quiz available': 'pagsusulit ang available',
  'quizzes available': 'mga pagsusulit ang available',
  'GO': 'SIMULA',
  'LEVEL': 'ANTAS',
  'CLEARED': 'NAKUMPLETO',
  'READY': 'HANDANG SIMULAN',
  'LOCKED': 'NAKA-LOCK',
  'questions': 'mga tanong',
  'XP for first pass': 'XP sa unang pagpasa',
  'Replay level': 'Ulitin ang antas',
  'Start level': 'Simulan ang antas',
  'Clear Level': 'Kumpletuhin muna ang Antas',
  'EXTRA PRACTICE': 'DAGDAG NA PAGSASANAY',
  'Practice quizzes': 'Mga pagsusulit para magsanay',
  'Start quiz': 'Simulan ang pagsusulit',
  'CYBERCRIME LEARNING PATH': 'LANDAS NG PAG-AARAL SA CYBERCRIME',
  'Level up your knowledge.': 'Palawakin ang iyong kaalaman.',
  'Work through textbook-based challenges that grow from core concepts to applied case analysis. Score at least': 'Sagutan ang mga hamong batay sa aklat, mula sa mga pangunahing konsepto hanggang sa pagsusuri ng mga kaso. Kumuha ng hindi bababa sa',
  '% to clear a level and earn': '% upang makumpleto ang antas at makakuha ng',
  'levels cleared': 'antas ang nakumpleto',
  'XP advances one profile level': 'XP para umangat ng isang antas sa profile',
  'Course levels': 'Mga antas ng kurso',
  'KNOWLEDGE CHECK': 'PAGSUBOK SA KAALAMAN',
  'QUESTIONS': 'MGA TANONG',
  'Submit answers': 'Ipasa ang mga sagot',
  'COURSE LEVEL': 'ANTAS NG KURSO',
  'PASS': 'PUMASA',
  'Excellent work!': 'Napakahusay!',
  'Good progress!': 'Maganda ang progreso!',
  'Keep learning!': 'Magpatuloy sa pag-aaral!',
  'You earned': 'Nakakuha ka ng',
  'XP for correct answers.': 'XP sa mga tamang sagot.',
  'You need at least': 'Kailangan mong makakuha ng hindi bababa sa',
  '% to clear this level and unlock the next one.': '% upang makumpleto ang antas na ito at ma-unlock ang susunod.',
  'Level cleared! You earned': 'Nakumpleto ang antas! Nakakuha ka ng',
  'is now open.': 'ay bukas na.',
  'You cleared the full course.': 'Nakumpleto mo ang buong kurso.',
  'You cleared this level earlier, so no extra level XP was awarded.': 'Nakumpleto mo na ang antas na ito kaya wala nang karagdagang XP para rito.',
  'Avatar unlocked:': 'Na-unlock na avatar:',
  '✓ Correct answer': '✓ Tamang sagot',
  '! Review this one': '! Balikan ang tanong na ito',
  'QUESTION': 'TANONG',
  'Your answer:': 'Sagot mo:',
  'No answer selected': 'Walang piniling sagot',
  'Best answer:': 'Pinakamainam na sagot:',
  'Why it matters': 'Bakit ito mahalaga',
  'QUIZ COMPLETE': 'TAPOS NA ANG PAGSUSULIT',
  'LEVEL CLEARED': 'NAKUMPLETO ANG ANTAS',
  'LEVEL NOT CLEARED': 'HINDI PA NAKUMPLETO ANG ANTAS',
  'Total questions': 'Kabuuang tanong',
  'Correct': 'Tama',
  'Incorrect': 'Mali',
  'Final score': 'Pinal na puntos',
  'Continue learning': 'Magpatuloy sa pag-aaral',
  'LEARN FROM EACH ROUND': 'MATUTO SA BAWAT ROUND',
  'Answer review': 'Pagrepaso ng mga sagot',
  'Choose your next challenge': 'Piliin ang susunod mong hamon',
  'Sharpen your instincts solo, or face another learner in the arena.': 'Hasain ang iyong kaalaman sa pagsasanay o makipagtagisan sa ibang mag-aaral.',
  'Challenge modes': 'Mga uri ng hamon',
  'Quiz': 'Pagsusulit',
  'quizzes ready to play': 'pagsusulit na puwedeng laruin',
  'quiz ready to play': 'pagsusulit na puwedeng laruin',
  'PLAY': 'LARUIN',
  'PvP Match': 'PvP na Laban',
  'Challenge another learner': 'Hamunin ang ibang mag-aaral',
  'Arena is getting ready': 'Inihahanda ang arena',
  'FIND MATCH': 'MAGHANAP NG KALABAN',
  'UNAVAILABLE': 'HINDI PA AVAILABLE',
  '5 rounds · 15 seconds each': '5 round · 15 segundo bawat isa',
  'The course question bank needs at least five questions.': 'Kailangan ng hindi bababa sa limang tanong sa course question bank.',
  'CYBERWISE · MISSION CONTROL': 'CYBERWISE · SENTRO NG MISYON',
  'PvP leaderboard players': 'Mga manlalaro sa PvP leaderboard',
  'The leaderboard starts with the first match': 'Magsisimula ang leaderboard sa unang laban',
  'Earn PvP XP by answering correctly and winning matches.': 'Kumuha ng PvP XP sa pagsagot nang tama at pagkapanalo sa mga laban.',
  'YOUR RANK': 'RANGGO MO',
  'WIN': 'PANALO',
  'WINS': 'PANALO',
  'RANKED BY XP': 'AYON SA XP',
  'Leaderboard': 'Leaderboard',
  'Looking for an opponent': 'Naghahanap ng kalaban',
  'Connecting you with another learner…': 'Ikinokonekta ka sa ibang mag-aaral…',
  'Cancel search': 'Kanselahin ang paghahanap',
  'Opponent found!': 'May nahanap nang kalaban!',
  'Get ready to play': 'Maghanda sa paglalaro kasama si',
  'ROUND': 'ROUND',
  'VS': 'LABAN KAY',
  'Forfeit match': 'Sumuko sa laban',
  'Return to arena': 'Bumalik sa arena',
  'Match in progress': 'Tuloy ang laban',
  'Answer before the timer runs out. Correct answers earn PvP XP.': 'Sumagot bago matapos ang oras. May PvP XP sa mga tamang sagot.',
  'Opponent': 'Kalaban',
  'Loading match…': 'Iniloload ang laban…',
  'Both answers are locked. The timer will reveal the result…': 'Nakapirmi na ang mga sagot. Ipapakita ng timer ang resulta…',
  'Answer locked in. Waiting for the round to end…': 'Naipasa na ang sagot. Hintayin matapos ang round…',
  'Choose your answer before the timer ends.': 'Piliin ang sagot bago matapos ang oras.',
  'Match complete': 'Tapos na ang laban',
  'DONE': 'TAPOS',
  'It’s a draw.': 'Tabla ang laban.',
  'You won the match!': 'Ikaw ang nanalo sa laban!',
  'Your opponent won this match.': 'Nanalo ang kalaban mo sa laban na ito.',
  'Find another match': 'Humanap ng panibagong laban',
  'Match complete.': 'Tapos na ang laban.',
  'ROUND COMPLETE': 'TAPOS NA ANG ROUND',
  'REVEAL': 'RESULTA',
  'Both players scored a point!': 'Parehong nakakuha ng puntos ang mga manlalaro!',
  'You scored a point!': 'Nakakuha ka ng puntos!',
  'No points this round.': 'Walang puntos sa round na ito.',
  'Correct answer:': 'Tamang sagot:',
  'You: no answer': 'Ikaw: walang sagot',
  'Next round starting…': 'Magsisimula na ang susunod na round…',
  'REVEALING': 'IPINAPAKITA NA',
  'Time is up. Revealing the answer…': 'Ubos na ang oras. Ipinapakita na ang sagot…',
  'Searching for another learner… Keep this page open.': 'Naghahanap ng ibang mag-aaral… Huwag isara ang pahinang ito.',
  'Match with another learner to start.': 'Makipaglaban sa ibang mag-aaral upang magsimula.',
  'Joining the matchmaking queue…': 'Sumasali sa pila para makahanap ng kalaban…',
  'Still searching.': 'Patuloy na naghahanap.',
  'Forfeit this match? Your opponent will be awarded the win.': 'Susuko ka ba sa laban? Ituturing na panalo ang kalaban mo.',
  'The arena request failed.': 'Hindi nagtagumpay ang kahilingan sa arena.',
  'Match in progress.': 'Tuloy ang laban.',
  'The leaderboard starts with the first match': 'Magsisimula ang leaderboard sa unang laban',
  'Earn PvP XP by answering correctly and winning matches.': 'Kumuha ng PvP XP sa pagsagot nang tama at pagkapanalo sa mga laban.',
  'YOUR LEARNING JOURNEY': 'ANG IYONG PAGKATUTO',
  'Level up your cyber smarts.': 'Paghusayin ang iyong kaalaman sa cyber.',
  'Complete each course level to earn XP, increase your profile level, and unlock new avatars.': 'Kumpletuhin ang bawat antas ng kurso upang makakuha ng XP, umangat sa profile, at mag-unlock ng mga avatar.',
  'CURRENT RANK': 'KASALUKUYANG RANGGO',
  'Progress to next level': 'Progreso papunta sa susunod na antas',
  'XP to next level': 'XP bago ang susunod na antas',
  'Next:': 'Susunod:',
  'Pass a course level with at least': 'Pumasa sa antas ng kurso nang may hindi bababa sa',
  '% to earn': '% upang makakuha ng',
  'once. Practice quizzes award': 'nang isang beses. May',
  'XP per correct answer.': 'XP sa bawat tamang sagot sa mga pagsasanay.',
  'Total XP': 'Kabuuang XP',
  'Quizzes completed': 'Mga natapos na pagsusulit',
  'Average score': 'Karaniwang puntos',
  'Different quizzes tried': 'Iba’t ibang pagsusulit na sinubukan',
  'COURSE PATH': 'LANDAS NG KURSO',
  'Score at least': 'Kumuha ng hindi bababa sa',
  '% to unlock the next level. You can replay cleared levels for practice.': '% upang ma-unlock ang susunod na antas. Maaari mong ulitin ang mga natapos na antas para magsanay.',
  'Continue course': 'Ipagpatuloy ang kurso',
  'Review course': 'Balikan ang kurso',
  'REWARDS': 'MGA GANTIMPALA',
  'Achievements': 'Mga tagumpay',
  'Collect badges as you build your cyber safety skills.': 'Mangolekta ng mga badge habang pinauunlad ang iyong kaalaman sa kaligtasan sa cyber.',
  'View all': 'Tingnan lahat',
  'YOUR COLLECTION': 'ANG IYONG KOLEKSIYON',
  'Achievement badges': 'Mga badge ng tagumpay',
  'badges earned': 'badge ang nakuha',
  'Close badges': 'Isara ang mga badge',
  'Earned': 'Nakuha',
  'Locked': 'Naka-lock',
  'RECENT ACTIVITY': 'KAMAKAILANG AKTIBIDAD',
  'Your quiz history': 'Kasaysayan ng mga pagsusulit mo',
  'Browse quizzes': 'Tingnan ang mga pagsusulit',
  'Your first level is waiting': 'Naghihintay ang unang antas mo',
  'Complete a quiz to earn XP, build your progress, and start unlocking achievements.': 'Kumpletuhin ang pagsusulit upang makakuha ng XP, umusad, at mag-unlock ng mga tagumpay.',
  'Explore quizzes': 'Tingnan ang mga pagsusulit',
  'correct': 'tama',
  'MAKE IT YOURS': 'GAWING IYO',
  'Choose your avatar': 'Pumili ng avatar',
  'Start as Regular Civilian. Reach new profile levels to unlock more characters.': 'Magsimula bilang Karaniwang Mamamayan. Umangat sa profile upang mag-unlock ng iba pang karakter.',
  'avatars unlocked': 'avatar ang na-unlock',
  'Change avatar': 'Palitan ang avatar',
  'Close avatar selection': 'Isara ang pagpili ng avatar',
  'Cancel': 'Kanselahin',
  'Save avatar': 'I-save ang avatar',
  'PREFERENCES': 'MGA PREFERENSIYA',
  'App language': 'Wika ng app',
  'Choose English or Tagalog for your CyberWise experience.': 'Pumili ng English o Tagalog para sa iyong paggamit ng CyberWise.',
  'Language': 'Wika',
  'Save language': 'I-save ang wika',
  'ACCOUNT SETTINGS': 'MGA SETTING NG ACCOUNT',
  'Your information': 'Impormasyon mo',
  'Update the details connected to your learning account.': 'I-update ang mga detalye ng iyong learning account.',
  'Display name': 'Pangalan sa profile',
  'Shown across your learning space.': 'Makikita sa iyong learning space.',
  'Full name': 'Buong pangalan',
  'Save name': 'I-save ang pangalan',
  'Username': 'Username',
  'Used to identify your account.': 'Ginagamit upang makilala ang iyong account.',
  '3–24 letters, numbers, dots, dashes, or underscores.': '3–24 na letra, numero, tuldok, gitling, o underscore.',
  'Save username': 'I-save ang username',
  'Email address': 'Email address',
  'Your registered account email.': 'Email na nakarehistro sa account mo.',
  'Email changes are managed by account support.': 'Makipag-ugnayan sa suporta upang palitan ang email.',
  'Change password': 'Palitan ang password',
  'Use at least 10 characters.': 'Gumamit ng hindi bababa sa 10 karakter.',
  'Current password': 'Kasalukuyang password',
  'New password': 'Bagong password',
  'Confirm new password': 'Kumpirmahin ang bagong password',
  'Show': 'Ipakita',
  'Hide': 'Itago',
  'Update password': 'I-update ang password',
  'Ready to go?': 'Handa ka na bang umalis?',
  'Your account stays saved for next time.': 'Naka-save ang account mo para sa susunod.',
  'Log out': 'Mag-log out',
  'Log out of CyberWise?': 'Mag-log out sa CyberWise?',
  'Forfeit this match? Your opponent will be awarded the win.': 'Susuko ka ba sa laban? Ituturing na panalo ang kalaban mo.',
  'Avatar saved.': 'Na-save ang avatar.',
  'Display name updated.': 'Na-update ang pangalan sa profile.',
  'Username updated.': 'Na-update ang username.',
  'Password changed securely.': 'Ligtas na napalitan ang password.',
  'Language preference saved.': 'Na-save ang piniling wika.',
  'Dashboard navigation': 'Menu ng dashboard',
  'Challenge': 'Hamon',
  'Challenge modes': 'Mga uri ng hamon',
  'PvP matchmaking': 'Paghahanap ng kalaban sa PvP',
  'Return to arena': 'Bumalik sa arena',
  'News': 'Balita',
  'Home': 'Home',
  'Progress': 'Progreso',
  'Profile': 'Profile',
  'Challenges': 'Mga Hamon',
  'CYBERWISE ARENA': 'ARENA NG CYBERWISE',
  'LIVE DUEL': 'LIVE NA LABAN',
  'HEAD-TO-HEAD CHALLENGE': 'HARAP-HARAPANG HAMON',
  'Return to arena': 'Bumalik sa arena',
  'SCAM AWARENESS': 'KAMALAYAN SA MGA SCAM',
  'Recognize the pattern.': 'Kilalanin ang mga palatandaan.',
  'Explore common scam tactics, learn what to look for, and find a safer next step.': 'Alamin ang karaniwang taktika ng scam, ang mga dapat bantayan, at ang mas ligtas na hakbang.',
  'All guides': 'Lahat ng gabay',
  'BROWSE BY TOPIC': 'MAGHANAP AYON SA PAKSA',
  'Scam categories': 'Mga kategorya ng scam',
  'PRACTICAL GUIDES': 'MGA PRAKTIKAL NA GABAY',
  'Build your scam-spotting skills': 'Hasain ang kakayahang kumilala ng scam',
  'available': 'available',
  'Warning signs · Prevention tips': 'Mga babala · Mga tip sa pag-iwas',
  'Read guide': 'Basahin ang gabay',
  'Guides for this topic are coming soon.': 'Malapit nang magkaroon ng mga gabay para sa paksang ito.',
  'Warning signs': 'Mga palatandaan ng panganib',
  'How to protect yourself': 'Paano protektahan ang sarili',
  'CYBERWISE THREAT BRIEFING': 'ULAT SA MGA BANTA SA CYBERWISE',
  'Know what’s happening.': 'Alamin ang mga nangyayari.',
  'Stay one step ahead.': 'Laging isang hakbang na mas handa.',
  'The cybercrime stories worth your attention, gathered from trusted security newsrooms and ready to explore.': 'Mga balita tungkol sa cybercrime mula sa mga mapagkakatiwalaang newsroom na mahalagang malaman.',
  'FOLLOW THE SIGNAL': 'SUNDAN ANG MGA BALITA',
  'THREAT': 'BANTA',
  'RADAR': 'RADAR',
  'fresh headlines': 'bagong balita',
  'news stories': 'balita',
  'STORIES': 'MGA BALITA',
  'PICK YOUR SIGNAL': 'PUMILI NG PAKSA',
  'Explore by topic': 'Maghanap ayon sa paksa',
  'Filter topics': 'Salain ayon sa paksa',
  'All topics': 'Lahat ng paksa',
  'YOUR SELECTED SIGNAL': 'NAPILING PAKSA',
  'Stories in this topic': 'Mga balita sa paksang ito',
  'FRESH FROM THE FEED': 'PINAKABAGONG BALITA',
  'More stories in this topic': 'Iba pang balita sa paksang ito',
  'Latest headlines': 'Pinakabagong mga balita',
  'live stories': 'live na balita',
  'WATCH & LEARN': 'PANOORIN AT MATUTO',
  'Videos related to the news': 'Mga bidyong kaugnay ng balita',
  'videos': 'bidyo',
  'No stories in this topic yet': 'Wala pang balita sa paksang ito',
  'No stories available yet': 'Wala pang available na balita',
  'Try another topic or check back soon for fresh cybersecurity headlines.': 'Sumubok ng ibang paksa o bumalik para sa mga bagong balita tungkol sa cybersecurity.',
  'Updated automatically from': 'Awtomatikong ina-update mula sa',
  'Latest feed headlines load when the news service refreshes.': 'Lalabas ang pinakabagong balita kapag nag-refresh ang serbisyo.',
  'Headlines and summaries are provided by their publishers. Open a story to read the original coverage.': 'Ang mga pamagat at buod ay mula sa mga tagapaglathala. Buksan ang balita upang mabasa ang orihinal na ulat.',
  'Read': 'Basahin',
  'RELATED VIDEO': 'KAUGNAY NA BIDYO',
  'Watch briefing video': 'Panoorin ang bidyo ng ulat',
  'Back to all news': 'Bumalik sa lahat ng balita',
  'Original source:': 'Orihinal na pinagmulan:',
  'View your learning progress': 'Tingnan ang progreso mo sa pag-aaral',
  'Explore the quiz challenge': 'Tingnan ang hamon sa pagsusulit',
  'Good to see you,': 'Mabuti at narito ka,',
  'Small, practical lessons make safer habits easier to build. Pick up where you left off or explore something new.': 'Mas madaling bumuo ng ligtas na gawi sa pamamagitan ng maiikli at praktikal na aralin. Ituloy ang nasimulan o tumuklas ng bago.',
  'Explore a guide': 'Tumingin ng gabay',
  'LEARN · PRACTICE · PROTECT': 'MATUTO · MAGSANAY · MAG-INGAT',
  'YOUR CYBERWISE HOME': 'IYONG CYBERWISE HOME',
  'YOUR PROGRESS': 'IYONG PROGRESO',
  'Learning at a glance': 'Buod ng pag-aaral',
  'Practice a quiz': 'Magsanay sa pagsusulit',
  'Quiz attempts': 'Mga pagsubok sa pagsusulit',
  'Scam guides': 'Mga gabay sa scam',
  'News briefings': 'Mga ulat sa balita',
  'LEARNING PATH': 'LANDAS NG PAG-AARAL',
  'Choose your next step': 'Piliin ang susunod na hakbang',
  'ready to try': 'handa nang subukan',
  'Scam awareness': 'Kamalayan sa scam',
  'Browse categories, learn warning signs, and get simple prevention steps.': 'Tingnan ang mga kategorya, alamin ang mga babala, at sundin ang mga simpleng hakbang sa pag-iwas.',
  'GUIDES': 'MGA GABAY',
  'Cybercrime news': 'Balita sa cybercrime',
  'Follow recent stories and open the original source when you want more detail.': 'Subaybayan ang mga bagong balita at buksan ang orihinal na pinagmulan para sa dagdag na detalye.',
  'BRIEFINGS': 'MGA ULAT',
  'Knowledge quiz': 'Pagsusulit sa kaalaman',
  'Practice realistic online safety decisions and review what each answer teaches.': 'Magsanay gumawa ng ligtas na pasya online at alamin ang aral sa bawat sagot.',
  'PRACTICE': 'PAGSASANAY',
  'Open module': 'Buksan ang bahagi',
  'LATEST RESULT': 'PINAKABAGONG RESULTA',
  'Last completed': 'Huling natapos',
  'Try another quiz': 'Sumubok ng ibang pagsusulit',
  'Your learning progress': 'Progreso mo sa pag-aaral',
  'Open video:': 'Buksan ang bidyo:',
  'Play video:': 'I-play ang bidyo:',
  'Close': 'Isara',
  'View all': 'Tingnan lahat',
  'Profile & Settings': 'Profile at Mga Setting',
  'Learning Progress': 'Progreso sa Pag-aaral',
  'Learning dashboard': 'Dashboard sa Pag-aaral',
  'Take quiz': 'Sagutan ang pagsusulit',
  'Quiz results': 'Resulta ng pagsusulit',
  'Cybercrime news': 'Balita sa cybercrime',
  'News article': 'Balita',
  'Quiz unavailable': 'Hindi available ang pagsusulit',
  'Cybercrime Foundations': 'Mga Batayan ng Cybercrime',
  'Learn core terms, crime classifications, and how to reason from evidence.': 'Alamin ang mahahalagang termino, uri ng krimen, at pagsusuri batay sa ebidensiya.',
  'Threats and Deception': 'Mga Banta at Panlilinlang',
  'Distinguish common scams, social-engineering tactics, and malware behavior.': 'Pag-ibahin ang mga karaniwang scam, taktika ng panlilinlang, at kilos ng malware.',
  'Recognizing Cyber Offenses': 'Pagkilala sa mga Paglabag sa Cyber',
  'Apply the distinctions among access, interception, data, and system offenses.': 'Ihambing ang mga paglabag sa pag-access, pagharang, datos, at sistema.',
  'Philippine Laws and Agencies': 'Mga Batas at Ahensiya sa Pilipinas',
  'Connect legal frameworks and agencies to their subject matter without assuming guilt.': 'Iugnay ang mga batas at ahensiya sa saklaw ng mga ito nang hindi agad nagpapalagay ng pagkakasala.',
  'Security Principles': 'Mga Prinsipyo ng Seguridad',
  'Use core security principles to choose appropriate protections.': 'Gamitin ang mga pangunahing prinsipyo ng seguridad sa pagpili ng angkop na proteksiyon.',
  'Risk and Incident Response': 'Panganib at Pagtugon sa Insidente',
  'Assess threats and weaknesses, then choose proportionate response steps.': 'Suriin ang mga banta at kahinaan, at piliin ang angkop na hakbang sa pagtugon.',
  'Digital Evidence Analysis': 'Pagsusuri sa Digital na Ebidensiya',
  'Evaluate what digital records can establish, and where their limits remain.': 'Suriin kung ano ang mapatutunayan ng mga digital na tala at kung ano ang mga limitasyon ng mga ito.',
  'Preservation and Forensics': 'Pagpapanatili at Forensics',
  'Protect evidence integrity and understand controlled forensic handling.': 'Panatilihin ang integridad ng ebidensiya at unawain ang wastong paghawak dito.',
  'Investigation and Reporting': 'Imbestigasyon at Pag-uulat',
  'Plan lawful, objective investigations and communicate limitations clearly.': 'Magplano ng legal at patas na imbestigasyon at malinaw na ipaliwanag ang mga limitasyon nito.',
  'Applied Case Analysis': 'Pagsusuri ng mga Kaso',
  'Combine offense concepts, evidence limits, and safe next steps in case scenarios.': 'Pagsamahin ang mga konsepto ng paglabag, limitasyon ng ebidensiya, at ligtas na susunod na hakbang sa mga sitwasyon.',
  'Scam Investigator Finale': 'Huling Hamon ng Imbestigador sa Scam',
  'Analyze layered Philippine scam scenarios and choose evidence-led responses.': 'Suriin ang masalimuot na mga scam sa Pilipinas at pumili ng tugong batay sa ebidensiya.',
  'Clear the previous level first.': 'Kumpletuhin muna ang naunang antas.',
  'Levels unlock in order. Score at least': 'Sunod-sunod na naa-unlock ang mga antas. Kumuha ng hindi bababa sa',
  '% on the current level to continue.': '% sa kasalukuyang antas upang magpatuloy.',
  'Back to the course path': 'Bumalik sa landas ng kurso',
  'Match unavailable': 'Hindi available ang laban',
  'This match does not exist or is not yours.': 'Wala ang laban na ito o hindi ito sa iyo.',
  'We could not find that page.': 'Hindi namin mahanap ang pahinang ito.',
  'We could not save that change.': 'Hindi namin na-save ang pagbabagong iyon.',
  'Request expired': 'Nag-expire ang kahilingan',
  'Please return and try again.': 'Bumalik at subukan muli.',
  'Sign in': 'Mag-sign in',
  'CYBERWISE MASCOT': 'MASCOT NG CYBERWISE',
  'Voice on': 'Bukas ang boses',
  'Voice off': 'Patay ang boses',
  'Choose an answer or listen to a question.': 'Pumili ng sagot o makinig sa tanong.',
  'Mascot voice is off.': 'Patay ang boses ng mascot.',
  'Using device voice with approximate lip sync.': 'Gumagamit ng boses ng device na may tinatayang galaw ng labi.',
  'Voice ready.': 'Handa na ang boses.',
  'Device voice could not finish speaking.': 'Hindi natapos ng boses ng device ang pagsasalita.',
  'Filipino voice unavailable; using the device voice.': 'Hindi available ang boses na Filipino; gagamitin ang boses ng device.',
  'Mascot is speaking.': 'Nagsasalita ang mascot.',
  'Could not play speech. Try again.': 'Hindi mapatugtog ang pagsasalita. Subukan muli.',
  'The built-in Tagalog copy is unavailable; using the English dialogue.': 'Hindi available ang nakalaang saling Tagalog; gagamitin ang usapang English.',
  'Device speech is unavailable for this dialogue.': 'Hindi available ang pagsasalita ng device para sa usapang ito.',
  'Allow audio playback in your browser to hear the mascot.': 'Payagan ang pag-play ng audio sa browser upang marinig ang mascot.',
  'Exit quiz': 'Lumabas sa pagsusulit',
  'Exit this quiz? Your answers will be discarded.': 'Lalabas ka ba sa pagsusulit? Mabubura ang mga sagot mo.',
  'QUIZ MODE': 'MODE NG PAGSUSULIT',
  'Ready for your challenge?': 'Handa ka na ba sa hamon?',
  'Start in full screen and turn your device sideways. Your mascot will stay with you in the corner while you play.': 'Magsimula sa full screen at itagilid ang device. Mananatili sa sulok ang mascot habang naglalaro ka.',
  'Enter full-screen quiz': 'Buksan ang full-screen na pagsusulit',
  'Cancel and return to courses': 'Kanselahin at bumalik sa mga kurso',
  'Full screen is required before you can answer.': 'Kailangan ang full screen bago ka makasagot.',
  'Start in landscape': 'Magsimula nang pahiga',
  'Full screen is on. Rotate your device to landscape to begin.': 'Naka-on ang full screen. Itagilid ang device upang magsimula.',
  'This browser does not support full-screen quiz mode. Try a current desktop or mobile browser.': 'Hindi sinusuportahan ng browser na ito ang full-screen na pagsusulit. Gumamit ng updated na desktop o mobile browser.',
  'Rotate your device to landscape to continue.': 'Itagilid ang device upang magpatuloy.',
  'Full screen was blocked. Allow it in your browser, then try again.': 'Na-block ang full screen. Payagan ito sa browser at subukan muli.',
  'Hi! I can read each question aloud and cheer you on as you answer.': 'Kaya kong basahin nang malakas ang bawat tanong at suportahan ka habang sumasagot.',
  'MASCOT SAYS': 'SINASABI NG MASCOT',
  'Submit answer': 'Ipasa ang sagot',
  'Pick an answer first, then submit it.': 'Pumili muna ng sagot bago ito ipasa.',
  'Hear question': 'Pakinggan ang tanong',
  'Checking your answer.': 'Sinusuri ang sagot mo.',
  'Answer explanation': 'Paliwanag sa sagot',
  "Let's review the answer": 'Balikan natin ang sagot',
  'Tamang sagot': 'Tamang sagot',
  'Tama ang sagot!': 'Tama ang sagot!',
  'Suriin natin ang sagot': 'Suriin natin ang sagot',
  'I could not check that answer. Try submitting again.': 'Hindi masuri ang sagot. Subukang ipasa muli.',
  'Previous': 'Nauna',
  'Next question': 'Susunod na tanong',
  'Wait for your answer feedback before submitting.': 'Hintayin ang puna sa sagot bago magpasa.',
  'Nice work finishing the quiz. Want to hear how you did?': 'Mahusay at natapos mo ang pagsusulit. Gusto mo bang pakinggan ang resulta?',
  'Hear my results': 'Pakinggan ang resulta ko',
  'Quiz complete.': 'Tapos na ang pagsusulit.',
  'Here is your quiz feedback.': 'Narito ang puna sa pagsusulit mo.',
  'Hear explanations for incorrect answers in question order': 'Pakinggan ang paliwanag sa mga maling sagot ayon sa pagkakasunod-sunod ng tanong',
  'The browser cannot play speech.': 'Hindi makapagpatugtog ng pagsasalita ang browser.',
  'Could not check that answer.': 'Hindi masuri ang sagot na iyon.',
  'Reviewing your missed answers in question order.': 'Binabalikan ang mga hindi nasagot nang tama ayon sa pagkakasunod-sunod ng tanong.',
  'Practice safer choices': 'Magsanay gumawa ng mas ligtas na pasya',
  'Sign in to submit answers and save your results.': 'Mag-sign in upang magpasa ng mga sagot at mai-save ang iyong resulta.',
  'Return home': 'Bumalik sa home',
  'Scam awareness': 'Kamalayan sa scam',
  'Scam guide': 'Gabay sa scam',
  'PvP Match': 'PvP na Laban',
  'Challenge': 'Hamon',
  'Regular Civilian': 'Karaniwang Mamamayan',
  'PNP Police Officer': 'Pulis ng PNP',
  'BFP Firefighter': 'Bumbero ng BFP',
  'BJMP Jail Officer': 'Opisyal ng BJMP',
  'Security Guard': 'Guwardiya',
  'NBI Investigator': 'Imbestigador ng NBI',
  'Traffic Enforcer': 'Enforcer sa Trapiko',
  'Coast Guard Officer': 'Opisyal ng Coast Guard',
  'Barangay Tanod': 'Tanod ng Barangay',
  'Detective': 'Detektib',
  'Cybercrime Investigator': 'Imbestigador sa Cybercrime',
  'Emergency Responder': 'Responde sa Emerhensiya',
  'First Steps': 'Mga Unang Hakbang',
  'Sharp Eye': 'Matalas na Mata',
  'Perfect Signal': 'Perpektong Senyales',
  'Practice Pro': 'Eksperto sa Pagsasanay',
  'Knowledge Collector': 'Tagakolekta ng Kaalaman',
  'Rising Star': 'Sumisikat na Bituin',
  'Quiz Marathon': 'Maraton ng Pagsusulit',
  'Topic Explorer': 'Tagatuklas ng Paksa',
  'Steady Signal': 'Matatag na Senyales',
  'CyberWise Champion': 'Kampeon ng CyberWise',
  'Complete your first quiz.': 'Kumpletuhin ang unang pagsusulit.',
  'Score 80% or higher on a quiz.': 'Makakuha ng 80% o higit pa sa isang pagsusulit.',
  'Get every answer right in a quiz.': 'Sagutin nang tama ang lahat ng tanong sa isang pagsusulit.',
  'Complete five quizzes.': 'Kumpletuhin ang limang pagsusulit.',
  'Complete quizzes on three different topics.': 'Kumpletuhin ang mga pagsusulit sa tatlong magkaibang paksa.',
  'Reach Level 5.': 'Umabot sa Antas 5.',
  'Complete ten quizzes.': 'Kumpletuhin ang sampung pagsusulit.',
  'Complete quizzes in five different topics.': 'Kumpletuhin ang mga pagsusulit sa limang magkaibang paksa.',
  'Average 80% or higher across five quizzes.': 'Magkaroon ng 80% o mas mataas na average sa limang pagsusulit.',
  'Earn 500 XP.': 'Kumuha ng 500 XP.'
}));

const ranks = new Map([
  ['Digital Rookie', 'Baguhang Digital'],
  ['Signal Scout', 'Tagasubaybay ng Senyales'],
  ['Scam Spotter', 'Tagatukoy ng Scam'],
  ['Cyber Sleuth', 'Imbestigador sa Cyber'],
  ['Cyber Guardian', 'Tagapagtanggol sa Cyber'],
  ['CyberWise Champion', 'Kampeon ng CyberWise']
]);

export function translateTagalogCopy(value) {
  const text = String(value ?? '');
  const exact = translations.get(text);
  if (exact) return exact;
  if (ranks.has(text)) return ranks.get(text);

  let match = /^(.*?) · CyberWise$/.exec(text);
  if (match) {
    const title = translateTagalogCopy(match[1]);
    if (title !== match[1]) return `${title} · CyberWise`;
  }

  match = /^Level (\d+) · (.+)$/.exec(text);
  if (match) return `Antas ${match[1]} · ${ranks.get(match[2]) || match[2]}`;

  match = /^Level (\d+): (.+)$/.exec(text);
  if (match) return `Antas ${match[1]}: ${translations.get(match[2]) || match[2]}`;

  match = /^(\d+) \/ (\d+) XP · (\d+) XP to Level (\d+)$/.exec(text);
  if (match) return `${match[1]} / ${match[2]} XP · ${match[3]} XP bago ang Antas ${match[4]}`;

  match = /^(\d+) (quiz|quizzes) available$/.exec(text);
  if (match) return `${match[1]} ${match[1] === '1' ? 'pagsusulit ang available' : 'mga pagsusulit ang available'}`;

  match = /^(\d+) (quiz|quizzes) ready to play$/.exec(text);
  if (match) return `${match[1]} ${match[1] === '1' ? 'pagsusulit na puwedeng laruin' : 'mga pagsusulit na puwedeng laruin'}`;

  match = /^LEVEL (\d+)$/.exec(text);
  if (match) return `ANTAS ${match[1]}`;

  match = /^Clear Level (\d+) first$/.exec(text);
  if (match) return `Kumpletuhin muna ang Antas ${match[1]}`;

  match = /^(\d+) questions?$/.exec(text);
  if (match) return `${match[1]} ${match[1] === '1' ? 'tanong' : 'mga tanong'}`;

  match = /^(\d+) quizzes? ready to try$/.exec(text);
  if (match) return `${match[1]} pagsusulit na handang subukan`;

  match = /^(\d+) guides? in this view$/.exec(text);
  if (match) return `${match[1]} gabay sa pahinang ito`;

  match = /^(\d+) XP for first pass$/.exec(text);
  if (match) return `${match[1]} XP sa unang pagpasa`;

  match = /^(\d+) \/ (\d+) levels cleared$/.exec(text);
  if (match) return `${match[1]} / ${match[2]} antas ang nakumpleto`;

  match = /^Score at least (\d+)% to clear a level and earn (\d+) XP\.$/.exec(text);
  if (match) return `Kumuha ng hindi bababa sa ${match[1]}% upang makumpleto ang antas at makakuha ng ${match[2]} XP.`;

  match = /^Work through textbook-based challenges that grow from core concepts to applied case analysis\. Score at least (\d+)% to clear a level and earn (\d+) XP\.$/.exec(text);
  if (match) return `Sagutan ang mga hamong batay sa aklat, mula sa mga pangunahing konsepto hanggang sa pagsusuri ng mga kaso. Kumuha ng hindi bababa sa ${match[1]}% upang makumpleto ang antas at makakuha ng ${match[2]} XP.`;

  match = /^(\d+) XP advances one profile level$/.exec(text);
  if (match) return `${match[1]} XP para umangat ng isang antas sa profile`;

  match = /^COURSE LEVEL (\d+) · PASS (\d+)% · (\d+) QUESTIONS$/.exec(text);
  if (match) return `ANTAS NG KURSO ${match[1]} · PUMASA SA ${match[2]}% · ${match[3]} TANONG`;

  match = /^KNOWLEDGE CHECK · (\d+) QUESTIONS$/.exec(text);
  if (match) return `PAGSUBOK SA KAALAMAN · ${match[1]} TANONG`;

  match = /^ROUND (\d+) OF (\d+)$/.exec(text);
  if (match) return `ROUND ${match[1]} SA ${match[2]}`;

  match = /^ROUND (\d+) COMPLETE$/.exec(text);
  if (match) return `TAPOS NA ANG ROUND ${match[1]}`;

  match = /^ROUND (\d+)$/.exec(text);
  if (match) return `ROUND ${match[1]}`;

  match = /^Reading question (\d+) and its choices\.$/.exec(text);
  if (match) return `Binabasa ang tanong ${match[1]} at ang mga pagpipilian nito.`;

  match = /^Listen to question (\d+) and its choices$/.exec(text);
  if (match) return `Pakinggan ang tanong ${match[1]} at ang mga pagpipilian nito`;

  match = /^Play video: (.+)$/.exec(text);
  if (match) return `I-play ang bidyo: ${match[1]}`;

  match = /^Read (.+)$/.exec(text);
  if (match) return `Basahin ang ${match[1]}`;

  match = /^Question (\d+) of (\d+)$/.exec(text);
  if (match) return `Tanong ${match[1]} sa ${match[2]}`;

  match = /^Submit your answer for question (\d+) before finishing the quiz\.$/.exec(text);
  if (match) return `Ipasa ang sagot sa tanong ${match[1]} bago tapusin ang pagsusulit.`;

  match = /^Hear (\d+) missed answers?$/.exec(text);
  if (match) return `Pakinggan ang ${match[1]} maling sagot`;

  match = /^(\d+) of (\d+) badges earned$/.exec(text);
  if (match) return `${match[1]} sa ${match[2]} badge ang nakuha`;

  match = /^(\d+) \/ (\d+) XP to next level$/.exec(text);
  if (match) return `${match[1]} / ${match[2]} XP bago ang susunod na antas`;

  match = /^Pass a course level with at least (\d+)% to earn (\d+) XP once\. Practice quizzes award (\d+) XP per correct answer\.$/.exec(text);
  if (match) return `Pumasa sa antas ng kurso nang may hindi bababa sa ${match[1]}% upang makakuha ng ${match[2]} XP nang isang beses. May ${match[3]} XP sa bawat tamang sagot sa mga pagsasanay.`;

  match = /^Score at least (\d+)% to unlock the next level\. You can replay cleared levels for practice\.$/.exec(text);
  if (match) return `Kumuha ng hindi bababa sa ${match[1]}% upang ma-unlock ang susunod na antas. Maaari mong ulitin ang mga natapos na antas para magsanay.`;

  match = /^Level (\d+) · (\d+) of (\d+) avatars unlocked$/.exec(text);
  if (match) return `Antas ${match[1]} · ${match[2]} sa ${match[3]} avatar ang na-unlock`;

  match = /^Unlock at Level (\d+)$/.exec(text);
  if (match) return `I-unlock sa Antas ${match[1]}`;

  match = /^Next: (.+)$/.exec(text);
  if (match) return `Susunod: ${ranks.get(match[1]) || match[1]}`;

  match = /^(\d+) of (\d+) correct$/.exec(text);
  if (match) return `${match[1]} sa ${match[2]} ang tama`;

  match = /^(\d+) correct$/.exec(text);
  if (match) return `${match[1]} ang tama`;

  match = /^(\d+) (WIN|WINS)$/.exec(text);
  if (match) return `${match[1]} ${match[1] === '1' ? 'PANALO' : 'PANALO'}`;

  match = /^Get ready to play (.+)\.$/.exec(text);
  if (match) return `Maghanda sa paglalaro kasama si ${match[1]}.`;

  match = /^Playing against (.+)$/.exec(text);
  if (match) return `Kalaban mo si ${match[1]}`;

  match = /^You (\d+)$/.exec(text);
  if (match) return `Ikaw ${match[1]}`;

  match = /^(.+) scored a point!$/.exec(text);
  if (match && match[1] !== 'You') return `${match[1]} ay nakakuha ng puntos!`;

  match = /^Correct answer: ([A-D])\. (.+)$/.exec(text);
  if (match) return `Tamang sagot: ${match[1]}. ${match[2]}`;

  const answerParts = text.split(' · ');
  if (answerParts.length === 2 && answerParts.every(part => /^(You|.+): /.test(part))) {
    return answerParts.map(part => part
      .replace(/^You: /, 'Ikaw: ')
      .replace(/: no answer$/, ': walang sagot')
      .replace(/\(correct\)/g, '(tama)')
      .replace(/\(incorrect\)/g, '(mali)')).join(' · ');
  }

  match = /^You earned (\d+) XP\.$/.exec(text);
  if (match) return `Nakakuha ka ng ${match[1]} XP.`;

  match = /^(.+?) You earned (\d+) XP\.$/.exec(text);
  if (match) return `${translateTagalogCopy(match[1])} ${translateTagalogCopy(`You earned ${match[2]} XP.`)}`;

  match = /^You earned (\d+) XP for correct answers\.$/.exec(text);
  if (match) return `Nakakuha ka ng ${match[1]} XP sa mga tamang sagot.`;

  match = /^You need at least (\d+)% to clear this level and unlock the next one\.$/.exec(text);
  if (match) return `Kailangan mong makakuha ng hindi bababa sa ${match[1]}% upang makumpleto ang antas na ito at ma-unlock ang susunod.`;

  match = /^Level cleared! You earned (\d+) XP\.(.*)$/.exec(text);
  if (match) {
    const detail = /^ Level (\d+) is now open\.$/.exec(match[2]);
    const fullCourse = match[2] === ' You cleared the full course.';
    return `Nakumpleto ang antas! Nakakuha ka ng ${match[1]} XP.${detail ? ` Antas ${detail[1]} ay bukas na.` : fullCourse ? ' Nakumpleto mo ang buong kurso.' : ''}`;
  }

  match = /^Avatar unlocked: (.+)\.$/.exec(text);
  if (match) return `Na-unlock na avatar: ${match[1]}.`;

  match = /^Updated automatically from (.+)\.$/.exec(text);
  if (match) return `Awtomatikong ina-update mula sa ${match[1]}.`;

  match = /^(\d+) STORIES$/.exec(text);
  if (match) return `${match[1]} NA BALITA`;

  match = /^All topics \((\d+)\)$/.exec(text);
  if (match) return `Lahat ng paksa (${match[1]})`;

  match = /^(\d+) (story|stories)$/.exec(text);
  if (match) return `${match[1]} ${match[1] === '1' ? 'balita' : 'balita'}`;

  match = /^(\d+) live stories$/.exec(text);
  if (match) return `${match[1]} live na balita`;

  match = /^(\d+) videos$/.exec(text);
  if (match) return `${match[1]} bidyo`;

  return text;
}
