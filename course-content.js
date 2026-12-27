const question = (text, options, correct, explanation, category) => ({
  question: text,
  a: options[0],
  b: options[1],
  c: options[2],
  d: options[3],
  correct,
  explanation,
  category
});

export const COURSE_PASS_PERCENTAGE = 80;
export const COURSE_LEVEL_XP = 100;

export const COURSE_LEVELS = [
  {
    level: 1,
    title: 'Cybercrime Foundations',
    description: 'Learn core terms, crime classifications, and how to reason from evidence.',
    questions: [
      question('A person sends a deceptive message online to persuade a buyer to transfer money. Which description best fits the computer’s role?', ['It is the target of a cyber-dependent crime in every case.', 'It is an instrument used to facilitate a cyber-enabled offense.', 'It proves the sender’s identity.', 'It makes the conduct lawful because it happened online.'], 'B', 'A computer can help commit a traditional crime; the facts determine the offense.', 'Fundamentals'),
      question('An attacker disrupts a server, while a scammer uses a messaging app to trick someone into sending money. Which classification is most accurate?', ['Both are cyber-dependent crimes.', 'Both are cyber-enabled crimes.', 'The server attack is cyber-dependent; the scam is cyber-enabled.', 'The server attack is cyber-enabled; the scam is cyber-dependent.'], 'C', 'Cyber-dependent crimes target systems or data; cyber-enabled crimes use technology to commit traditional crimes.', 'Crime concepts'),
      question('A computer is used to send a fraudulent payment request to a victim. In this situation, the computer is best described as:', ['The instrument of the suspected offense.', 'The person legally responsible.', 'The evidence custodian.', 'The victim vulnerability.'], 'A', 'An instrument is the tool used to commit an offense; the target is what it affects.', 'Crime concepts'),
      question('Which item can qualify as digital evidence in an investigation?', ['Only files recovered from a seized computer.', 'Messages, logs, or other digital information that is relevant and properly obtained.', 'Any online post, regardless of authenticity.', 'An account name by itself, as conclusive proof of identity.'], 'B', 'Messages and logs can be evidence if they are relevant, lawfully collected, and verified.', 'Digital evidence'),
      question('A suspect uses a false profile name. What is the soundest conclusion about online anonymity?', ['The person cannot be identified.', 'The profile name conclusively identifies the person.', 'Anonymity may complicate attribution but does not guarantee that identification is impossible.', 'Only the service provider can investigate the matter.'], 'C', 'A fake profile can hide identity, but other records may help identify who acted.', 'Attribution')
    ]
  },
  {
    level: 2,
    title: 'Threats and Deception',
    description: 'Distinguish common scams, social-engineering tactics, and malware behavior.',
    questions: [
      question('A fake bank alert arrives by SMS and links to a fraudulent sign-in page. Which terms best describe the delivery method and tactic?', ['Vishing and pretexting.', 'Smishing and phishing.', 'Baiting and ransomware.', 'A worm and business email compromise.'], 'B', 'Smishing is phishing by text; phishing tricks people into sharing information or acting unsafely.', 'Social engineering'),
      question('A malicious program attaches itself to a host file, while another can replicate across networks without attaching to one. Which pairing is correct?', ['Worm; virus.', 'Virus; worm.', 'Trojan; spyware.', 'Ransomware; adware.'], 'B', 'Viruses attach to files; worms spread between systems without a host file.', 'Malware'),
      question('An app is disguised as a useful utility but secretly monitors a user’s activity after installation. Which threat is most directly described?', ['A Trojan horse with spyware behavior.', 'A write blocker.', 'A forensic image.', 'A distributed denial-of-service attack.'], 'A', 'A Trojan pretends to be legitimate software; spyware secretly tracks activity or collects data.', 'Malware'),
      question('A victim’s files become inaccessible and a payment demand appears. Which response best follows the study guide?', ['Pay immediately because payment guarantees restoration.', 'Preserve relevant records, follow a safe incident-response plan, and seek qualified help.', 'Delete all records before reporting.', 'Publish the suspected person’s name online.'], 'B', 'Paying ransomware does not guarantee recovery; preserve evidence and follow a safe response plan.', 'Incident response'),
      question('A parcel text unexpectedly requests card details and an OTP through a link. What is the safest next step?', ['Open the link on another device.', 'Reply asking the sender to prove who they are.', 'Use the courier’s official app or website and do not provide the OTP.', 'Forward the message to friends to check if it is real.'], 'C', 'Check delivery alerts through the official app or site, and never share an OTP.', 'Scam prevention')
    ]
  },
  {
    level: 3,
    title: 'Recognizing Cyber Offenses',
    description: 'Apply the distinctions among access, interception, data, and system offenses.',
    questions: [
      question('A person enters another user’s account without permission but does not alter any information. Which concept is most directly implicated?', ['Illegal access.', 'Data interference.', 'System interference.', 'Computer-related forgery.'], 'A', 'Illegal access means entering a computer system without permission.', 'RA 10175'),
      question('A person captures a non-public data transmission by technical means without authority. Which concept best matches the conduct?', ['Illegal access.', 'Illegal interception.', 'Computer-related identity theft.', 'Availability.'], 'B', 'Illegal interception means capturing private data communications without permission.', 'RA 10175'),
      question('An unauthorized actor deletes a database record, while another attack seriously interrupts a service. Which pairing best distinguishes the conduct?', ['System interference; data interference.', 'Data interference; system interference.', 'Forgery; illegal interception.', 'Identity theft; illegal access.'], 'B', 'Data interference changes or deletes data; system interference seriously disrupts a computer system.', 'RA 10175'),
      question('Someone changes digital records so that inauthentic data will be treated as genuine for legal purposes. Which concept is the closest fit?', ['Computer-related forgery.', 'Online harassment.', 'Illegal interception.', 'Cyber hygiene.'], 'A', 'Computer-related forgery makes false digital data appear authentic for legal use.', 'RA 10175'),
      question('A suspicious program is found on a device. Which additional fact is most important before concluding that a particular person committed an offense?', ['The program’s file size.', 'Whether the device was recently updated.', 'Evidence connecting the person to the conduct and any required intent or lack of authority.', 'The number of contacts saved on the device.'], 'C', 'A suspicious file alone cannot prove who acted; check authorization, intent, and other evidence.', 'Legal analysis')
    ]
  },
  {
    level: 4,
    title: 'Philippine Laws and Agencies',
    description: 'Connect legal frameworks and agencies to their subject matter without assuming guilt.',
    questions: [
      question('Which law is the principal Philippine statute specifically addressing several cybercrime offenses?', ['Republic Act No. 10175.', 'Republic Act No. 10173.', 'Republic Act No. 11934.', 'Republic Act No. 9995.'], 'A', 'RA 10175 is the Cybercrime Prevention Act of 2012.', 'Philippine law'),
      question('A company is reviewing how it collects, stores, and protects customers’ personal information. Which law is most directly relevant?', ['RA 10173, the Data Privacy Act.', 'RA 11934, the SIM Registration Act.', 'RA 10175 only.', 'The Rules on Electronic Evidence only.'], 'A', 'RA 10173, the Data Privacy Act, governs how personal information is processed and protected.', 'Philippine law'),
      question('A report concerns a person asked to receive and forward suspicious funds through a bank account. Which newer law does the textbook identify as relevant to money muling?', ['RA 12010, the Anti-Financial Account Scamming Act.', 'RA 11313, the Safe Spaces Act.', 'RA 9995, the Anti-Photo and Video Voyeurism Act.', 'RA 11930, the child-protection statute.'], 'A', 'RA 12010 addresses specified financial-account scams, including money muling.', 'Philippine law'),
      question('Which statement about an IP address is legally and evidentially cautious?', ['It always proves which person used a device.', 'It may identify a connection or network but does not alone prove who acted.', 'It is never useful in an investigation.', 'It proves that the account holder intended a crime.'], 'B', 'An IP address identifies a connection, not necessarily the person using it.', 'Digital evidence'),
      question('Which agency is described in the material as coordinating government efforts concerning cybercrime?', ['Cybercrime Investigation and Coordinating Center (CICC).', 'National Privacy Commission (NPC).', 'Securities and Exchange Commission (SEC).', 'Department of Migrant Workers (DMW).'], 'A', 'CICC coordinates government efforts to prevent and respond to cybercrime.', 'Agencies')
    ]
  },
  {
    level: 5,
    title: 'Security Principles',
    description: 'Use core security principles to choose appropriate protections.',
    questions: [
      question('A school limits student-record access to authorized staff, detects unauthorized edits, and keeps systems reachable during normal operations. Which sequence names the three information-security goals?', ['Integrity, availability, confidentiality.', 'Confidentiality, integrity, availability.', 'Authentication, authorization, non-repudiation.', 'Availability, attribution, authentication.'], 'B', 'Confidentiality limits access; integrity protects accuracy; availability keeps systems usable.', 'Information security'),
      question('A user successfully signs in, but the system prevents them from opening a restricted file. Which distinction is illustrated?', ['Authentication verifies identity; authorization determines permitted actions.', 'Authorization verifies identity; authentication determines permitted actions.', 'Encryption is the same as authentication.', 'A firewall performs both identity and evidence verification.'], 'A', 'Authentication checks who you are; authorization controls what you can do.', 'Access control'),
      question('A staff member only needs to read a case file to perform assigned work. Which control best reflects least privilege?', ['Give the staff member administrator rights for convenience.', 'Give read-only access to the necessary file and nothing more.', 'Share a common account with the whole office.', 'Disable audit logs to reduce clutter.'], 'B', 'Least privilege gives people only the access they need for their work.', 'Access control'),
      question('A password manager creates unique passwords, and an authenticator app adds a separate approval step. What is the main security benefit?', ['The password manager makes every device invulnerable.', 'Multi-factor authentication adds a verification factor beyond the password.', 'The authenticator proves the user’s legal identity to a court.', 'Unique passwords prevent all social engineering.'], 'B', 'MFA adds another type of verification, making account takeover harder.', 'Cyber hygiene'),
      question('A clinic needs to recover from accidental deletion or ransomware. Which measure best supports recovery?', ['A backup kept separately and tested for restoration.', 'A screenshot of the file list.', 'One shared password for every account.', 'A public copy of the patient database.'], 'A', 'Separate, tested backups help restore data after deletion or ransomware.', 'Information security')
    ]
  },
  {
    level: 6,
    title: 'Risk and Incident Response',
    description: 'Assess threats and weaknesses, then choose proportionate response steps.',
    questions: [
      question('A small office has outdated software that could be exploited by malware. Which terms describe the actor or event, the weakness, and the possibility of harm?', ['Vulnerability, threat, risk.', 'Threat, vulnerability, risk.', 'Risk, evidence, threat.', 'Incident, authorization, vulnerability.'], 'B', 'Threats can exploit vulnerabilities; risk measures the likelihood and impact of harm.', 'Risk management'),
      question('An organization discovers a suspicious login and begins its incident-response plan. What is the best first approach?', ['Assess urgency and possible harm, then follow the authorized response plan.', 'Immediately accuse the account owner publicly.', 'Delete logs to prevent confusion.', 'Pay an unknown caller who promises to fix it.'], 'A', 'First assess urgency and possible harm, then follow the authorized response plan.', 'Incident response'),
      question('A response team isolates an affected workstation under its incident plan to limit spread while preserving relevant records. What is this action primarily called?', ['Containment.', 'Attribution.', 'Authentication.', 'Non-repudiation.'], 'A', 'Containment limits incident spread or impact; follow the authorized response plan.', 'Incident response'),
      question('After containment, a team is ready to reconnect a restored system. Which consideration is most important?', ['Reconnect immediately so users can return to work.', 'Check that the system is safe and the restoration is reliable before resuming operations.', 'Erase all logs before reconnecting.', 'Assume a backup is clean because it exists.'], 'B', 'Check that restored systems are safe before reconnecting them.', 'Incident response'),
      question('A manager has limited time to address security weaknesses. Which method best supports prioritization?', ['Address the issue with the most technical-sounding name.', 'Assess threats, vulnerabilities, likelihood, and potential impact.', 'Fix only issues that have already caused a loss.', 'Treat every risk as equally urgent.'], 'B', 'Prioritize risks by their likelihood and potential impact.', 'Risk management')
    ]
  },
  {
    level: 7,
    title: 'Digital Evidence Analysis',
    description: 'Evaluate what digital records can establish, and where their limits remain.',
    questions: [
      question('A log shows a successful login from an unfamiliar network address. What can the log support most safely?', ['A lead about an event that should be corroborated with other records.', 'Conclusive proof of the named account holder’s identity.', 'Proof that a crime occurred in every case.', 'Proof that the system clock was accurate.'], 'A', 'Logs help reconstruct events, but verify their accuracy, source, and context.', 'Digital evidence'),
      question('A file’s metadata lists a creation date and author field. What is the most careful interpretation?', ['Metadata is always accurate and cannot be changed.', 'Metadata may provide context but can be altered and should be corroborated.', 'Metadata proves who physically created the file.', 'Metadata is never relevant.'], 'B', 'Metadata can offer clues, but it can be changed and does not prove authorship.', 'Digital evidence'),
      question('Investigators calculate a hash for a forensic copy and compare it with a later copy. What can a matching hash help establish?', ['That the copies are consistent for the data hashed.', 'Who created the original file.', 'That the underlying conduct was lawful.', 'That the data is relevant to every allegation.'], 'A', 'Matching hashes show copies are unchanged relative to each other, not who created them.', 'Digital forensics'),
      question('A screenshot appears to show a payment request, but the sender and context are disputed. Which evidence-quality issue should be examined?', ['Only the screen brightness.', 'Source, authenticity, surrounding communications, and lawful acquisition.', 'Whether the screenshot uses a popular phone model.', 'Whether the alleged sender has a public profile.'], 'B', 'Check the screenshot source, authenticity, context, and how it was obtained.', 'Evidence evaluation'),
      question('A cloud account contains relevant records held by a service provider. What should investigators consider before seeking those records?', ['Provider cooperation, jurisdiction, and the required legal process.', 'Only whether the user remembers the password.', 'That cloud data is automatically public.', 'That a screenshot replaces all provider records.'], 'A', 'Getting cloud records may require provider cooperation and the correct legal process.', 'Digital evidence')
    ]
  },
  {
    level: 8,
    title: 'Preservation and Forensics',
    description: 'Protect evidence integrity and understand controlled forensic handling.',
    questions: [
      question('A device is collected for examination. Which record best documents who handled it, when it changed hands, and where it was stored?', ['A chain-of-custody record.', 'A social-media post.', 'A password-reset email.', 'A risk register.'], 'A', 'Chain of custody records who collected, handled, transferred, and stored evidence.', 'Evidence preservation'),
      question('An examiner needs a bit-for-bit copy of storage media so the original can be protected during analysis. What should be created?', ['A forensic image.', 'A screenshot.', 'A restored backup with no documentation.', 'A file listing typed from memory.'], 'A', 'A forensic image is a bit-for-bit copy made using a controlled process.', 'Digital forensics'),
      question('During a suitable acquisition procedure, what is the purpose of a write blocker?', ['Preventing writes to the source storage device.', 'Proving the suspect’s intent.', 'Decrypting every file.', 'Increasing the device’s storage capacity.'], 'A', 'A write blocker helps prevent changes to original storage during collection.', 'Digital forensics'),
      question('Why may responders need to consider volatile data before powering off a device?', ['It may be lost when the device is powered off or its state changes.', 'It is always more reliable than stored data.', 'It can only be collected from a cloud provider.', 'It cannot be relevant to an investigation.'], 'A', 'Volatile data can disappear when a device is turned off or changed.', 'Evidence preservation'),
      question('A collected item has no unique identifier and was placed in an uncontrolled storage area. Which evidence-handling concerns are raised?', ['Labeling and secure storage.', 'Authentication and least privilege only.', 'Phishing and spoofing.', 'Availability and non-repudiation only.'], 'A', 'Label evidence clearly and store it securely to prevent loss, damage, or unauthorized access.', 'Evidence preservation')
    ]
  },
  {
    level: 9,
    title: 'Investigation and Reporting',
    description: 'Plan lawful, objective investigations and communicate limitations clearly.',
    questions: [
      question('Before examining devices in a suspected account-takeover case, what should a sound investigation plan identify?', ['Objectives, possible evidence, legal authority, and investigative steps.', 'Only the suspected person’s name.', 'A conclusion to use before reviewing records.', 'A public statement about who is guilty.'], 'A', 'Planning keeps an investigation relevant, organized, and within legal authority.', 'Investigation'),
      question('Login alerts, messages, and payment records have timestamps from different systems. Which technique helps compare their sequence?', ['Timeline analysis.', 'Data minimization.', 'Password hashing.', 'Pyramid recruitment analysis.'], 'A', 'A timeline orders events so records from different sources can be compared.', 'Investigation'),
      question('One account name and one IP address point toward a person, but the person denies using the account. What should an investigator do?', ['Treat the identifiers as conclusive.', 'Assess multiple independent sources and alternative explanations before attribution.', 'Ignore all digital evidence.', 'Publish the identifiers to ask the public to decide.'], 'B', 'Use multiple sources; an account name or IP address alone may not identify the actor.', 'Attribution'),
      question('An examiner finds evidence consistent with unauthorized access but cannot determine which person used the device. How should the report present this?', ['State the uncertainty and distinguish observations from interpretations.', 'Name the most likely person as a fact.', 'Omit limitations to make the report persuasive.', 'Claim the result proves the entire offense.'], 'A', 'Separate observed facts from conclusions, and clearly state uncertainty.', 'Reporting'),
      question('A potentially relevant message is held by a provider. Which action best respects investigative safeguards?', ['Obtain it using the required legal process and document the method.', 'Ask an employee to access it using another person’s credentials.', 'Guess the account password.', 'Use a publicly posted screenshot as a substitute for lawful process.'], 'A', 'Use the required legal process and document how provider records are obtained.', 'Legal process')
    ]
  },
  {
    level: 10,
    title: 'Applied Case Analysis',
    description: 'Combine offense concepts, evidence limits, and safe next steps in case scenarios.',
    questions: [
      question('A buyer pays an online seller, receives no item, and is blocked. What is the most responsible initial assessment?', ['The seller is conclusively guilty of cybercrime.', 'Preserve the listing, messages, receipts, and transaction details; assess the facts before identifying an offense.', 'Delete the chat because the seller blocked the buyer.', 'Post the seller’s personal details online.'], 'B', 'Preserve records first; the evidence and legal elements determine which offense may apply.', 'Case analysis'),
      question('A fake profile uses a person’s photograph to request money from their friends. Which response best combines protection and evidence handling?', ['Save the profile URL and messages, report the account, and verify any request through a separate trusted channel.', 'Send money to see whether the profile is real.', 'Confront the suspected person using threats.', 'Assume the photograph proves who controls the account.'], 'A', 'Save the profile and messages, report it, and verify requests through a trusted channel.', 'Case analysis'),
      question('A staff member legitimately has read access to a file but alters it to create a false record for others to rely on. Which analysis is strongest?', ['Having some access automatically authorizes every action.', 'Assess authorization for the specific change and whether the inauthentic data was intended to be treated as genuine.', 'Any edit is system interference.', 'A file change alone proves fraudulent intent.'], 'B', 'Having access does not authorize every change; examine the action and intent.', 'Legal analysis'),
      question('A victim has paid a suspected scammer and is contacted by a stranger who guarantees recovery for an upfront fee. What should the victim do?', ['Pay quickly before the offer expires.', 'Avoid the unsolicited offer and contact the bank, platform, or authorities through official channels.', 'Share account passwords so the stranger can investigate.', 'Give the stranger remote access to the device.'], 'B', 'Recovery scams target victims; use official channels and never share credentials or device access.', 'Scam prevention'),
      question('A company receives an email changing a supplier’s payment instructions. Which control directly addresses the risk described?', ['Independently verify the change through a previously trusted channel.', 'Reply to the same email asking for confirmation.', 'Assume a familiar display name proves the sender.', 'Disable MFA so the payment can proceed faster.'], 'A', 'Verify payment changes through a previously trusted contact method, not the email thread.', 'Social engineering')
    ]
  },
  {
    level: 11,
    title: 'Scam Investigator Finale',
    description: 'Analyze layered Philippine scam scenarios and choose evidence-led responses.',
    questions: [
      question('A scheme pays earlier participants using money from new participants, while a second scheme mainly rewards recruitment fees with little genuine retail activity. Which pairing is most accurate?', ['Ponzi scheme; pyramid recruitment scheme.', 'Pyramid recruitment scheme; Ponzi scheme.', 'Phishing; vishing.', 'Online selling scam; ransomware.'], 'A', 'Ponzi schemes use new funds to pay supposed returns; pyramid schemes profit mainly from recruitment.', 'Philippine scam patterns'),
      question('A student receives a commission to accept funds in a personal e-wallet and forward them to accounts named by a stranger. What is the safest assessment?', ['This is ordinary work because a commission is paid.', 'It may be money muling; do not move the funds and contact the financial provider or proper authorities.', 'The student is automatically guilty of every related offense.', 'The student should hide the transfer records.'], 'B', 'Money muling can involve criminal funds; do not forward money for strangers.', 'Philippine scam patterns'),
      question('An investment page guarantees unusually high returns and pressures people to recruit friends. Which next step is most appropriate?', ['Invest a small amount to test the promise.', 'Verify the entity and authority through official channels and do not rely on screenshots or recruitment pressure.', 'Treat guaranteed returns as proof of legitimacy.', 'Send money to a personal account to reserve a place.'], 'B', 'Treat guaranteed returns and recruitment pressure as red flags; verify the provider independently.', 'Philippine scam patterns'),
      question('A victim reports a text scam and provides an account name, screenshot, and payment receipt. What can investigators responsibly conclude from those items alone?', ['They prove the named account holder personally sent the message.', 'They are potential leads whose source, context, reliability, and connection to a person must be assessed.', 'They establish every element of an offense.', 'They are useless unless the victim knows the sender.'], 'B', 'Screenshots and account names are leads, not proof; check authenticity and who was involved.', 'Evidence evaluation'),
      question('A learner must choose one complete response after a suspected online scam. Which option best follows the study material?', ['Stop contact, preserve original records, secure affected accounts, contact the provider through official channels, and report truthfully.', 'Delete messages, accuse the profile publicly, and pay a recovery agent.', 'Share OTPs with the bank caller and wait for contact.', 'Forward the suspected link to classmates to see what it does.'], 'A', 'Stop contact, save evidence, secure accounts, and report through official channels.', 'Incident response')
    ]
  }
];

const courseExplanationsTagalog = [
  [
    "Maaaring gamitin ang computer sa karaniwang krimen; ang mga detalye ang tutukoy kung anong krimen ito.",
    "Cyber-dependent na krimen ang tumatarget sa system o data; cyber-enabled naman ang gumagamit ng teknolohiya sa tradisyonal na krimen.",
    "Ang instrumento ang gamit sa paggawa ng krimen; ang target naman ang pinatutungkulan nito.",
    "Maaaring ebidensiyang digital ang mensahe at log kung may kaugnayan, legal na nakuha, at napatunayan.",
    "Maaaring magtago ng pagkakakilanlan ang pekeng profile, pero makatutulong ang ibang rekord."
  ],
  [
    "Ang smishing ay phishing sa text; nililinlang ng phishing ang tao para magbahagi ng impormasyon o kumilos nang hindi ligtas.",
    "Kumakabit ang virus sa file; kumakalat ang worm sa mga system nang walang host file.",
    "Nagpapanggap na lehitimong software ang Trojan; lihim namang sumusubaybay o nangongolekta ng datos ang spyware.",
    "Hindi garantiya ng pagbawi ang pagbabayad sa ransomware; panatilihin ang ebidensiya at sundin ang ligtas na plano.",
    "Suriin ang delivery alert sa opisyal na app o site; huwag ibigay ang OTP."
  ],
  [
    "Ang illegal access ay pagpasok sa computer system nang walang pahintulot.",
    "Ang illegal interception ay pagkuha ng pribadong komunikasyon ng data nang walang pahintulot.",
    "Binabago o binubura ng data interference ang data; malubhang ginagambala naman ng system interference ang system.",
    "Ginagawang mukhang tunay para sa legal na gamit ng computer-related forgery ang pekeng digital data.",
    "Hindi sapat ang kahina-hinalang file para patunayan kung sino ang kumilos; suriin ang pahintulot, intensiyon, at ibang ebidensiya."
  ],
  [
    "Ang RA 10175 ay Cybercrime Prevention Act of 2012.",
    "Itinatakda ng RA 10173, Data Privacy Act, kung paano pinoproseso at pinoprotektahan ang personal na impormasyon.",
    "Tinutugunan ng RA 12010 ang ilang scam sa financial account, kabilang ang money muling.",
    "Tinutukoy ng IP address ang koneksiyon, hindi palaging ang taong gumamit nito.",
    "Pinag-uugnay ng CICC ang mga pagsisikap ng pamahalaan laban sa cybercrime."
  ],
  [
    "Nililimitahan ng confidentiality ang access; pinananatili ng integrity ang katumpakan; tinitiyak ng availability na magagamit ang system.",
    "Tinutukoy ng authentication kung sino ka; nililimitahan ng authorization ang maaari mong gawin.",
    "Binibigyan ng least privilege ang bawat tao ng access na kailangan lang sa trabaho.",
    "Nagdaragdag ang MFA ng ibang paraan ng beripikasyon kaya mas mahirap maagaw ang account.",
    "Nakakatulong ang hiwalay at nasubok na backup sa pagbawi ng data."
  ],
  [
    "Sinasamantala ng banta ang kahinaan; sinusukat ng risk ang posibilidad at epekto ng pinsala.",
    "Suriin muna ang pagkaapurahan at posibleng pinsala, saka sundin ang awtorisadong plano.",
    "Nililimitahan ng containment ang pagkalat o epekto ng insidente; sundin ang awtorisadong plano.",
    "Tiyaking ligtas ang naibalik na system bago ito ikonekta muli.",
    "Unahin ang panganib batay sa posibilidad at posibleng epekto."
  ],
  [
    "Tumutulong ang log sa pagsubaybay ng pangyayari, pero tiyakin ang katumpakan, pinagmulan, at konteksto nito.",
    "Nagbibigay ng pahiwatig ang metadata, pero maaari itong baguhin at hindi nito pinatutunayan ang gumawa.",
    "Ipinapakita ng magkaparehong hash na magkapareho ang mga kopya, hindi kung sino ang gumawa.",
    "Suriin ang pinagmulan, pagiging tunay, konteksto, at paraan ng pagkuha ng screenshot.",
    "Maaaring kailanganin ang pahintulot ng provider at wastong legal na proseso para makuha ang cloud records."
  ],
  [
    "Itinatala ng chain of custody kung sino ang kumuha, humawak, naglipat, at nag-imbak ng ebidensiya.",
    "Ang forensic image ay eksaktong kopya ng storage na ginawa sa kontroladong paraan.",
    "Tumutulong ang write blocker na pigilan ang pagbabago sa orihinal na storage habang kinokolekta ito.",
    "Maaaring mawala ang volatile data kapag pinatay o binago ang estado ng device.",
    "Lagyan ng malinaw na label at itago nang ligtas ang ebidensiya."
  ],
  [
    "Pinananatiling may kaugnayan, maayos, at legal ang imbestigasyon ng mabuting pagpaplano.",
    "Inaayos ng timeline ang mga pangyayari ayon sa oras para maikumpara ang mga rekord.",
    "Gumamit ng maraming sanggunian; maaaring hindi matukoy ng account name o IP lang kung sino ang kumilos.",
    "Paghiwalayin ang naobserbahang katotohanan sa konklusyon at ilahad ang mga hindi tiyak.",
    "Sundin ang legal na proseso at itala kung paano nakuha ang rekord sa provider."
  ],
  [
    "Panatilihin muna ang mga rekord; ang ebidensiya at batas ang tutukoy sa posibleng krimen.",
    "I-save ang profile at mga mensahe, i-report ito, at beripikahin ang hiling sa mapagkakatiwalaang paraan.",
    "Hindi pahintulot ang pagkakaroon ng access sa lahat ng pagbabago; suriin ang ginawa at layunin.",
    "Target ng recovery scam ang mga biktima; gumamit ng opisyal na paraan at huwag magbahagi ng credentials o access.",
    "Beripikahin ang pagbabago ng bayad sa dating pinagkakatiwalaang paraan, hindi sa email thread."
  ],
  [
    "Gumagamit ang Ponzi scheme ng bagong pondo para bayaran ang dating pangako; kumikita naman ang pyramid scheme sa pagrerekrut.",
    "Maaaring galing sa krimen ang perang ipinapadaan; huwag maglipat ng pera para sa estranghero.",
    "Babala ang garantisadong malaking kita at pamimilit mangrekrut; beripikahin nang hiwalay ang provider.",
    "Mga pahiwatig, hindi patunay, ang screenshot at account name; suriin ang pagiging tunay at kung sino ang sangkot.",
    "Itigil ang pakikipag-ugnayan, itago ang ebidensiya, protektahan ang account, at mag-ulat sa opisyal na paraan."
  ]
];

for (const [levelIndex, level] of COURSE_LEVELS.entries()) {
  const explanations = courseExplanationsTagalog[levelIndex];
  if (!explanations || explanations.length !== level.questions.length) {
    throw new Error(`Tagalog explanations are incomplete for course level ${level.level}.`);
  }
  level.questions.forEach((item, questionIndex) => {
    item.explanation_tl = explanations[questionIndex];
  });
}
