const TOPIC_VIDEOS = {
  'Account security': {
    url: 'https://www.youtube.com/watch?v=XIlF2qkav5c',
    title: 'Make Your Accounts Safer with Multifactor Authentication (MFA)',
    source: 'CISA'
  },
  'Account takeover': {
    url: 'https://www.youtube.com/watch?v=FZoB7yUGh7Y',
    title: 'Stop Online Crime with Strong Passwords',
    source: 'CISA'
  },
  'Business email compromise': {
    url: 'https://www.youtube.com/watch?v=JlQovysQBn0',
    title: 'Recognize and Report Phishing',
    source: 'CISA'
  },
  Cybercrime: {
    url: 'https://www.youtube.com/watch?v=FZoB7yUGh7Y',
    title: 'Stop Online Crime with Strong Passwords',
    source: 'CISA'
  },
  'Data breaches': {
    url: 'https://www.youtube.com/watch?v=XIlF2qkav5c',
    title: 'Make Your Accounts Safer with Multifactor Authentication (MFA)',
    source: 'CISA'
  },
  'Identity theft': {
    url: 'https://www.youtube.com/watch?v=FZoB7yUGh7Y',
    title: 'Stop Online Crime with Strong Passwords',
    source: 'CISA'
  },
  Phishing: {
    url: 'https://www.youtube.com/watch?v=JlQovysQBn0',
    title: 'Recognize and Report Phishing',
    source: 'CISA'
  },
  'Romance scams': {
    url: 'https://www.youtube.com/watch?v=lxReHY2SBrw',
    title: 'How a Romance Scammer Stole Over $700,000',
    source: 'FBI'
  },
  Ransomware: {
    url: 'https://www.youtube.com/watch?v=ckQswR0wAYw',
    title: 'PC6 Walkthrough: Ransomware Rhapsody',
    source: 'CISA'
  },
  'Shopping fraud': {
    url: 'https://www.youtube.com/watch?v=JlQovysQBn0',
    title: 'Recognize and Report Phishing',
    source: 'CISA'
  },
  Vulnerabilities: {
    url: 'https://www.youtube.com/watch?v=zCcX6aSXcLI',
    title: 'How to Update Software! (We Can Secure Our World)',
    source: 'CISA'
  }
};

export function relatedNewsVideoForTopic(topic) {
  return TOPIC_VIDEOS[topic] || null;
}
