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
      question('A person sends a deceptive message online to persuade a buyer to transfer money. Which description best fits the computer’s role?', ['It is the target of a cyber-dependent crime in every case.', 'It is an instrument used to facilitate a cyber-enabled offense.', 'It proves the sender’s identity.', 'It makes the conduct lawful because it happened online.'], 'B', 'Technology can be a tool for a traditional offense. The facts and legal elements still determine the applicable offense.', 'Fundamentals'),
      question('An attacker disrupts a server, while a scammer uses a messaging app to trick someone into sending money. Which classification is most accurate?', ['Both are cyber-dependent crimes.', 'Both are cyber-enabled crimes.', 'The server attack is cyber-dependent; the scam is cyber-enabled.', 'The server attack is cyber-enabled; the scam is cyber-dependent.'], 'C', 'A cyber-dependent offense requires digital technology and targets systems or data. A cyber-enabled offense is a traditional crime facilitated by technology.', 'Crime concepts'),
      question('A computer is used to send a fraudulent payment request to a victim. In this situation, the computer is best described as:', ['The instrument of the suspected offense.', 'The person legally responsible.', 'The evidence custodian.', 'The victim vulnerability.'], 'A', 'An instrument is the tool or means used to commit an offense; the target is what the conduct is directed against.', 'Crime concepts'),
      question('Which item can qualify as digital evidence in an investigation?', ['Only files recovered from a seized computer.', 'Messages, logs, or other digital information that is relevant and properly obtained.', 'Any online post, regardless of authenticity.', 'An account name by itself, as conclusive proof of identity.'], 'B', 'Digital evidence can include stored or transmitted information, but relevance, lawful acquisition, and authentication matter.', 'Digital evidence'),
      question('A suspect uses a false profile name. What is the soundest conclusion about online anonymity?', ['The person cannot be identified.', 'The profile name conclusively identifies the person.', 'Anonymity may complicate attribution but does not guarantee that identification is impossible.', 'Only the service provider can investigate the matter.'], 'C', 'False accounts can make attribution difficult, but investigators should assess multiple records rather than assume a person is untraceable.', 'Attribution')
    ]
  },
  {
    level: 2,
    title: 'Threats and Deception',
    description: 'Distinguish common scams, social-engineering tactics, and malware behavior.',
    questions: [
      question('A fake bank alert arrives by SMS and links to a fraudulent sign-in page. Which terms best describe the delivery method and tactic?', ['Vishing and pretexting.', 'Smishing and phishing.', 'Baiting and ransomware.', 'A worm and business email compromise.'], 'B', 'Smishing is phishing delivered by text message; phishing uses deception to obtain information or prompt an unsafe action.', 'Social engineering'),
      question('A malicious program attaches itself to a host file, while another can replicate across networks without attaching to one. Which pairing is correct?', ['Worm; virus.', 'Virus; worm.', 'Trojan; spyware.', 'Ransomware; adware.'], 'B', 'A virus attaches to a file or program. A worm can spread between systems without a host file.', 'Malware'),
      question('An app is disguised as a useful utility but secretly monitors a user’s activity after installation. Which threat is most directly described?', ['A Trojan horse with spyware behavior.', 'A write blocker.', 'A forensic image.', 'A distributed denial-of-service attack.'], 'A', 'A Trojan disguises malicious software as legitimate; spyware secretly monitors activity or collects information.', 'Malware'),
      question('A victim’s files become inaccessible and a payment demand appears. Which response best follows the study guide?', ['Pay immediately because payment guarantees restoration.', 'Preserve relevant records, follow a safe incident-response plan, and seek qualified help.', 'Delete all records before reporting.', 'Publish the suspected person’s name online.'], 'B', 'Ransomware payment does not guarantee recovery. Preserve evidence and prioritize safe response and recovery.', 'Incident response'),
      question('A parcel text unexpectedly requests card details and an OTP through a link. What is the safest next step?', ['Open the link on another device.', 'Reply asking the sender to prove who they are.', 'Use the courier’s official app or website and do not provide the OTP.', 'Forward the message to friends to check if it is real.'], 'C', 'Verify through an independently reached official channel and never disclose verification codes.', 'Scam prevention')
    ]
  },
  {
    level: 3,
    title: 'Recognizing Cyber Offenses',
    description: 'Apply the distinctions among access, interception, data, and system offenses.',
    questions: [
      question('A person enters another user’s account without permission but does not alter any information. Which concept is most directly implicated?', ['Illegal access.', 'Data interference.', 'System interference.', 'Computer-related forgery.'], 'A', 'Illegal access concerns access to all or part of a computer system without right. A final legal conclusion depends on the evidence and law.', 'RA 10175'),
      question('A person captures a non-public data transmission by technical means without authority. Which concept best matches the conduct?', ['Illegal access.', 'Illegal interception.', 'Computer-related identity theft.', 'Availability.'], 'B', 'Illegal interception concerns unauthorized technical interception of non-public computer-data transmissions.', 'RA 10175'),
      question('An unauthorized actor deletes a database record, while another attack seriously interrupts a service. Which pairing best distinguishes the conduct?', ['System interference; data interference.', 'Data interference; system interference.', 'Forgery; illegal interception.', 'Identity theft; illegal access.'], 'B', 'Data interference concerns unauthorized alteration, damage, or deletion of data; system interference concerns serious disruption of system functioning.', 'RA 10175'),
      question('Someone changes digital records so that inauthentic data will be treated as genuine for legal purposes. Which concept is the closest fit?', ['Computer-related forgery.', 'Online harassment.', 'Illegal interception.', 'Cyber hygiene.'], 'A', 'Computer-related forgery focuses on making inauthentic computer data appear authentic for legal purposes.', 'RA 10175'),
      question('A suspicious program is found on a device. Which additional fact is most important before concluding that a particular person committed an offense?', ['The program’s file size.', 'Whether the device was recently updated.', 'Evidence connecting the person to the conduct and any required intent or lack of authority.', 'The number of contacts saved on the device.'], 'C', 'A technical artifact alone does not establish who acted or whether legal elements are met. Attribution, authorization, intent, and context matter.', 'Legal analysis')
    ]
  },
  {
    level: 4,
    title: 'Philippine Laws and Agencies',
    description: 'Connect legal frameworks and agencies to their subject matter without assuming guilt.',
    questions: [
      question('Which law is the principal Philippine statute specifically addressing several cybercrime offenses?', ['Republic Act No. 10175.', 'Republic Act No. 10173.', 'Republic Act No. 11934.', 'Republic Act No. 9995.'], 'A', 'RA 10175 is the Cybercrime Prevention Act of 2012. Consult its current official text for legal interpretation.', 'Philippine law'),
      question('A company is reviewing how it collects, stores, and protects customers’ personal information. Which law is most directly relevant?', ['RA 10173, the Data Privacy Act.', 'RA 11934, the SIM Registration Act.', 'RA 10175 only.', 'The Rules on Electronic Evidence only.'], 'A', 'RA 10173 regulates personal-information processing and protection, subject to its requirements and exceptions.', 'Philippine law'),
      question('A report concerns a person asked to receive and forward suspicious funds through a bank account. Which newer law does the textbook identify as relevant to money muling?', ['RA 12010, the Anti-Financial Account Scamming Act.', 'RA 11313, the Safe Spaces Act.', 'RA 9995, the Anti-Photo and Video Voyeurism Act.', 'RA 11930, the child-protection statute.'], 'A', 'The material identifies RA 12010 as addressing specified financial-account scamming activities, including money muling. Facts and statutory elements still matter.', 'Philippine law'),
      question('Which statement about an IP address is legally and evidentially cautious?', ['It always proves which person used a device.', 'It may identify a connection or network but does not alone prove who acted.', 'It is never useful in an investigation.', 'It proves that the account holder intended a crime.'], 'B', 'An IP address can be a lead, but shared networks, devices, and other circumstances require corroboration.', 'Digital evidence'),
      question('Which agency is described in the material as coordinating government efforts concerning cybercrime?', ['Cybercrime Investigation and Coordinating Center (CICC).', 'National Privacy Commission (NPC).', 'Securities and Exchange Commission (SEC).', 'Department of Migrant Workers (DMW).'], 'A', 'The CICC coordinates government cybercrime prevention and response efforts. Different agencies have different mandates.', 'Agencies')
    ]
  },
  {
    level: 5,
    title: 'Security Principles',
    description: 'Use core security principles to choose appropriate protections.',
    questions: [
      question('A school limits student-record access to authorized staff, detects unauthorized edits, and keeps systems reachable during normal operations. Which sequence names the three information-security goals?', ['Integrity, availability, confidentiality.', 'Confidentiality, integrity, availability.', 'Authentication, authorization, non-repudiation.', 'Availability, attribution, authentication.'], 'B', 'Confidentiality limits access, integrity protects accuracy and completeness, and availability supports authorized access when needed.', 'Information security'),
      question('A user successfully signs in, but the system prevents them from opening a restricted file. Which distinction is illustrated?', ['Authentication verifies identity; authorization determines permitted actions.', 'Authorization verifies identity; authentication determines permitted actions.', 'Encryption is the same as authentication.', 'A firewall performs both identity and evidence verification.'], 'A', 'Authentication checks a claimed identity; authorization determines what that authenticated user may access or do.', 'Access control'),
      question('A staff member only needs to read a case file to perform assigned work. Which control best reflects least privilege?', ['Give the staff member administrator rights for convenience.', 'Give read-only access to the necessary file and nothing more.', 'Share a common account with the whole office.', 'Disable audit logs to reduce clutter.'], 'B', 'Least privilege provides only the access needed for assigned duties.', 'Access control'),
      question('A password manager creates unique passwords, and an authenticator app adds a separate approval step. What is the main security benefit?', ['The password manager makes every device invulnerable.', 'Multi-factor authentication adds a verification factor beyond the password.', 'The authenticator proves the user’s legal identity to a court.', 'Unique passwords prevent all social engineering.'], 'B', 'MFA requires two or more different verification types and makes account takeover more difficult, but it does not eliminate every risk.', 'Cyber hygiene'),
      question('A clinic needs to recover from accidental deletion or ransomware. Which measure best supports recovery?', ['A backup kept separately and tested for restoration.', 'A screenshot of the file list.', 'One shared password for every account.', 'A public copy of the patient database.'], 'A', 'Separate backups can help restore data after loss or damage, and restoration should be tested.', 'Information security')
    ]
  },
  {
    level: 6,
    title: 'Risk and Incident Response',
    description: 'Assess threats and weaknesses, then choose proportionate response steps.',
    questions: [
      question('A small office has outdated software that could be exploited by malware. Which terms describe the actor or event, the weakness, and the possibility of harm?', ['Vulnerability, threat, risk.', 'Threat, vulnerability, risk.', 'Risk, evidence, threat.', 'Incident, authorization, vulnerability.'], 'B', 'A threat can cause harm, a vulnerability is a weakness, and risk considers likelihood and impact.', 'Risk management'),
      question('An organization discovers a suspicious login and begins its incident-response plan. What is the best first approach?', ['Assess urgency and possible harm, then follow the authorized response plan.', 'Immediately accuse the account owner publicly.', 'Delete logs to prevent confusion.', 'Pay an unknown caller who promises to fix it.'], 'A', 'An initial assessment clarifies the allegation, urgency, possible harm, and available information before actions are planned.', 'Incident response'),
      question('A response team isolates an affected workstation under its incident plan to limit spread while preserving relevant records. What is this action primarily called?', ['Containment.', 'Attribution.', 'Authentication.', 'Non-repudiation.'], 'A', 'Containment limits the spread or impact of an incident. It should be performed by authorized responders under the plan.', 'Incident response'),
      question('After containment, a team is ready to reconnect a restored system. Which consideration is most important?', ['Reconnect immediately so users can return to work.', 'Check that the system is safe and the restoration is reliable before resuming operations.', 'Erase all logs before reconnecting.', 'Assume a backup is clean because it exists.'], 'B', 'Recovery includes checking that systems are safe before reconnecting them and validating restoration.', 'Incident response'),
      question('A manager has limited time to address security weaknesses. Which method best supports prioritization?', ['Address the issue with the most technical-sounding name.', 'Assess threats, vulnerabilities, likelihood, and potential impact.', 'Fix only issues that have already caused a loss.', 'Treat every risk as equally urgent.'], 'B', 'Risk assessment compares threats, weaknesses, likelihood, and impact to guide decisions.', 'Risk management')
    ]
  },
  {
    level: 7,
    title: 'Digital Evidence Analysis',
    description: 'Evaluate what digital records can establish, and where their limits remain.',
    questions: [
      question('A log shows a successful login from an unfamiliar network address. What can the log support most safely?', ['A lead about an event that should be corroborated with other records.', 'Conclusive proof of the named account holder’s identity.', 'Proof that a crime occurred in every case.', 'Proof that the system clock was accurate.'], 'A', 'Logs can help reconstruct events, but their accuracy, retention, collection, and context must be evaluated.', 'Digital evidence'),
      question('A file’s metadata lists a creation date and author field. What is the most careful interpretation?', ['Metadata is always accurate and cannot be changed.', 'Metadata may provide context but can be altered and should be corroborated.', 'Metadata proves who physically created the file.', 'Metadata is never relevant.'], 'B', 'Metadata can help explain a file’s history, but it may be changed and does not by itself establish authorship.', 'Digital evidence'),
      question('Investigators calculate a hash for a forensic copy and compare it with a later copy. What can a matching hash help establish?', ['That the copies are consistent for the data hashed.', 'Who created the original file.', 'That the underlying conduct was lawful.', 'That the data is relevant to every allegation.'], 'A', 'A hash comparison can help show that data has not changed between copies; it does not establish authorship, relevance, or legality.', 'Digital forensics'),
      question('A screenshot appears to show a payment request, but the sender and context are disputed. Which evidence-quality issue should be examined?', ['Only the screen brightness.', 'Source, authenticity, surrounding communications, and lawful acquisition.', 'Whether the screenshot uses a popular phone model.', 'Whether the alleged sender has a public profile.'], 'B', 'A screenshot may be useful, but investigators should assess authenticity, context, source, and how it was obtained.', 'Evidence evaluation'),
      question('A cloud account contains relevant records held by a service provider. What should investigators consider before seeking those records?', ['Provider cooperation, jurisdiction, and the required legal process.', 'Only whether the user remembers the password.', 'That cloud data is automatically public.', 'That a screenshot replaces all provider records.'], 'A', 'Cloud evidence may require provider cooperation and proper legal process, including attention to jurisdiction.', 'Digital evidence')
    ]
  },
  {
    level: 8,
    title: 'Preservation and Forensics',
    description: 'Protect evidence integrity and understand controlled forensic handling.',
    questions: [
      question('A device is collected for examination. Which record best documents who handled it, when it changed hands, and where it was stored?', ['A chain-of-custody record.', 'A social-media post.', 'A password-reset email.', 'A risk register.'], 'A', 'Chain of custody documents the collection, possession, transfer, storage, and examination of evidence.', 'Evidence preservation'),
      question('An examiner needs a bit-for-bit copy of storage media so the original can be protected during analysis. What should be created?', ['A forensic image.', 'A screenshot.', 'A restored backup with no documentation.', 'A file listing typed from memory.'], 'A', 'A forensic image is a bit-for-bit copy made through an appropriate forensic process.', 'Digital forensics'),
      question('During a suitable acquisition procedure, what is the purpose of a write blocker?', ['Preventing writes to the source storage device.', 'Proving the suspect’s intent.', 'Decrypting every file.', 'Increasing the device’s storage capacity.'], 'A', 'A write blocker helps reduce the risk of changing original data during certain forensic acquisition procedures.', 'Digital forensics'),
      question('Why may responders need to consider volatile data before powering off a device?', ['It may be lost when the device is powered off or its state changes.', 'It is always more reliable than stored data.', 'It can only be collected from a cloud provider.', 'It cannot be relevant to an investigation.'], 'A', 'Volatile information, such as some memory contents or active connections, may disappear when a device state changes.', 'Evidence preservation'),
      question('A collected item has no unique identifier and was placed in an uncontrolled storage area. Which evidence-handling concerns are raised?', ['Labeling and secure storage.', 'Authentication and least privilege only.', 'Phishing and spoofing.', 'Availability and non-repudiation only.'], 'A', 'An evidence label identifies an item, and secure storage limits unauthorized access or damage; both should be documented.', 'Evidence preservation')
    ]
  },
  {
    level: 9,
    title: 'Investigation and Reporting',
    description: 'Plan lawful, objective investigations and communicate limitations clearly.',
    questions: [
      question('Before examining devices in a suspected account-takeover case, what should a sound investigation plan identify?', ['Objectives, possible evidence, legal authority, and investigative steps.', 'Only the suspected person’s name.', 'A conclusion to use before reviewing records.', 'A public statement about who is guilty.'], 'A', 'Planning helps keep investigative actions relevant, structured, and within lawful authority.', 'Investigation'),
      question('Login alerts, messages, and payment records have timestamps from different systems. Which technique helps compare their sequence?', ['Timeline analysis.', 'Data minimization.', 'Password hashing.', 'Pyramid recruitment analysis.'], 'A', 'Timeline analysis arranges events chronologically and can help compare records from different sources.', 'Investigation'),
      question('One account name and one IP address point toward a person, but the person denies using the account. What should an investigator do?', ['Treat the identifiers as conclusive.', 'Assess multiple independent sources and alternative explanations before attribution.', 'Ignore all digital evidence.', 'Publish the identifiers to ask the public to decide.'], 'B', 'Attribution should rely on multiple sources; an account name or IP address alone may not identify the person who acted.', 'Attribution'),
      question('An examiner finds evidence consistent with unauthorized access but cannot determine which person used the device. How should the report present this?', ['State the uncertainty and distinguish observations from interpretations.', 'Name the most likely person as a fact.', 'Omit limitations to make the report persuasive.', 'Claim the result proves the entire offense.'], 'A', 'Objective reporting identifies limitations and alternative explanations and avoids unsupported assumptions.', 'Reporting'),
      question('A potentially relevant message is held by a provider. Which action best respects investigative safeguards?', ['Obtain it using the required legal process and document the method.', 'Ask an employee to access it using another person’s credentials.', 'Guess the account password.', 'Use a publicly posted screenshot as a substitute for lawful process.'], 'A', 'Access, disclosure, search, and seizure of computer data must follow applicable legal authority and procedures.', 'Legal process')
    ]
  },
  {
    level: 10,
    title: 'Applied Case Analysis',
    description: 'Combine offense concepts, evidence limits, and safe next steps in case scenarios.',
    questions: [
      question('A buyer pays an online seller, receives no item, and is blocked. What is the most responsible initial assessment?', ['The seller is conclusively guilty of cybercrime.', 'Preserve the listing, messages, receipts, and transaction details; assess the facts before identifying an offense.', 'Delete the chat because the seller blocked the buyer.', 'Post the seller’s personal details online.'], 'B', 'The textbook advises preserving records and avoiding assumptions; the facts and legal elements determine the appropriate offense.', 'Case analysis'),
      question('A fake profile uses a person’s photograph to request money from their friends. Which response best combines protection and evidence handling?', ['Save the profile URL and messages, report the account, and verify any request through a separate trusted channel.', 'Send money to see whether the profile is real.', 'Confront the suspected person using threats.', 'Assume the photograph proves who controls the account.'], 'A', 'Preserve account identifiers and messages, report through appropriate channels, and do not treat a profile image as proof of identity.', 'Case analysis'),
      question('A staff member legitimately has read access to a file but alters it to create a false record for others to rely on. Which analysis is strongest?', ['Having some access automatically authorizes every action.', 'Assess authorization for the specific change and whether the inauthentic data was intended to be treated as genuine.', 'Any edit is system interference.', 'A file change alone proves fraudulent intent.'], 'B', 'Authorization is action-specific; computer-related forgery requires examining the nature and purpose of the inauthentic data under the law.', 'Legal analysis'),
      question('A victim has paid a suspected scammer and is contacted by a stranger who guarantees recovery for an upfront fee. What should the victim do?', ['Pay quickly before the offer expires.', 'Avoid the unsolicited offer and contact the bank, platform, or authorities through official channels.', 'Share account passwords so the stranger can investigate.', 'Give the stranger remote access to the device.'], 'B', 'The material warns that recovery scams target prior victims. Use official channels and never provide credentials or remote access to an unknown person.', 'Scam prevention'),
      question('A company receives an email changing a supplier’s payment instructions. Which control directly addresses the risk described?', ['Independently verify the change through a previously trusted channel.', 'Reply to the same email asking for confirmation.', 'Assume a familiar display name proves the sender.', 'Disable MFA so the payment can proceed faster.'], 'A', 'Business email compromise can use impersonation or compromised accounts; payment changes should be independently verified.', 'Social engineering')
    ]
  },
  {
    level: 11,
    title: 'Scam Investigator Finale',
    description: 'Analyze layered Philippine scam scenarios and choose evidence-led responses.',
    questions: [
      question('A scheme pays earlier participants using money from new participants, while a second scheme mainly rewards recruitment fees with little genuine retail activity. Which pairing is most accurate?', ['Ponzi scheme; pyramid recruitment scheme.', 'Pyramid recruitment scheme; Ponzi scheme.', 'Phishing; vishing.', 'Online selling scam; ransomware.'], 'A', 'A Ponzi arrangement uses newer participants’ funds to pay supposed returns; a pyramid scheme relies mainly on recruiting new participants and their payments.', 'Philippine scam patterns'),
      question('A student receives a commission to accept funds in a personal e-wallet and forward them to accounts named by a stranger. What is the safest assessment?', ['This is ordinary work because a commission is paid.', 'It may be money muling; do not move the funds and contact the financial provider or proper authorities.', 'The student is automatically guilty of every related offense.', 'The student should hide the transfer records.'], 'B', 'The material warns that money-mule activity can involve criminal funds; liability depends on conduct, knowledge, and applicable law.', 'Philippine scam patterns'),
      question('An investment page guarantees unusually high returns and pressures people to recruit friends. Which next step is most appropriate?', ['Invest a small amount to test the promise.', 'Verify the entity and authority through official channels and do not rely on screenshots or recruitment pressure.', 'Treat guaranteed returns as proof of legitimacy.', 'Send money to a personal account to reserve a place.'], 'B', 'The guide highlights guaranteed returns, unclear business activity, and recruitment pressure as warning signs; verify independently.', 'Philippine scam patterns'),
      question('A victim reports a text scam and provides an account name, screenshot, and payment receipt. What can investigators responsibly conclude from those items alone?', ['They prove the named account holder personally sent the message.', 'They are potential leads whose source, context, reliability, and connection to a person must be assessed.', 'They establish every element of an offense.', 'They are useless unless the victim knows the sender.'], 'B', 'Digital records can be relevant, but authenticity, context, attribution, and legal elements require careful evaluation.', 'Evidence evaluation'),
      question('A learner must choose one complete response after a suspected online scam. Which option best follows the study material?', ['Stop contact, preserve original records, secure affected accounts, contact the provider through official channels, and report truthfully.', 'Delete messages, accuse the profile publicly, and pay a recovery agent.', 'Share OTPs with the bank caller and wait for contact.', 'Forward the suspected link to classmates to see what it does.'], 'A', 'The recommended response is to stop communication, preserve records, secure accounts, contact the provider, and report through appropriate channels.', 'Incident response')
    ]
  }
];
