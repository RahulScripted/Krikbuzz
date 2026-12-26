export interface LegalBlock {
  heading: string;
  body: string[];
}

export interface LegalDoc {
  title: string;
  intro: string;
  updated: string;
  blocks: LegalBlock[];
}

const CONTACT = 'hello@krikbuzz.live';

export const LEGAL_DOCS = {
  privacy: {
    title: 'Privacy Policy',
    intro:
      'This policy explains what Krikbuzz Live collects, why we collect it, and the choices you have. It applies to the website and the live match centre.',
    updated: '26 December 2026',
    blocks: [
      {
        heading: '1. What we collect',
        body: [
          'Account data: your email address, your display name, and your role (fan or admin). Authentication payloads are encrypted in transit with AES-256-GCM using environment-managed keys.',
          'Fan chat & prediction data: the messages you post in fan chat and the over/winner predictions you lock during the tournament.',
          'Moderation & safety data: if an administrator blocks an account, its chat messages are removed and it is excluded from leaderboards.',
          'Account & security emails: we send transactional alerts (welcome, sign-in alerts, email changes, password changes, and one-time 15-minute password reset links) through our SMTP email provider.',
          'We do not store payment card data. We do not sell your data.',
        ],
      },
      {
        heading: '2. Why we use it',
        body: [
          'To run your account and keep you signed in.',
          'To show fan chat and to keep it safe. Messages can be checked by automated moderation.',
          'To improve the match centre, for example to fix slow pages.',
          'To send account security alerts and one-time password reset links when requested.',
          'To meet legal duties, enforce rate limits, and stop abuse.',
        ],
      },
      {
        heading: '3. Cookies and local storage',
        body: [
          'We use local storage to keep your session and your display settings, such as the celebration effects switch.',
          'We do not use advertising cookies.',
        ],
      },
      {
        heading: '4. Sharing',
        body: [
          'We share data with the providers that host and run the service, such as our database and hosting providers. They may use your data only to give us the service.',
          'We may share data when the law requires it.',
        ],
      },
      {
        heading: '5. Keeping and deleting data',
        body: [
          'We keep account data while your account is open. We delete it when you ask us to close the account, unless the law says we must keep it.',
          'Chat messages can stay after you close your account. They appear without your name.',
        ],
      },
      {
        heading: '6. Your choices',
        body: [
          'You can ask to see, change, export or delete your data. Write to ' + CONTACT + '.',
          'You can turn off the celebration effects, sounds and confetti at any time.',
        ],
      },
      {
        heading: '7. Children',
        body: ['You must be 13 years old or older to use Krikbuzz Live.'],
      },
      {
        heading: '8. Changes',
        body: [
          'We can change this policy. When we make a big change, we show a notice on the site and update the date above.',
        ],
      },
    ],
  },
  terms: {
    title: 'Terms and Conditions',
    intro:
      'These terms are a contract between you and Krikbuzz Live. By using the site, you agree to them.',
    updated: '26 December 2026',
    blocks: [
      {
        heading: '1. Your account',
        body: [
          'Give true details and keep your password private. You are responsible for what happens with your account.',
          'Do not share your account. Do not make more than one account to get around a ban.',
          'Password reset links expire after 15 minutes and can only be used once. Do not forward them to anyone.',
        ],
      },
      {
        heading: '2. Fair use of the match centre',
        body: [
          'Do not post hate, threats, spam or unlawful content in fan chat.',
          'Do not try to break the service, copy its data with bots, or hide your identity to abuse it.',
          'We can remove content and suspend or close an account that breaks these terms.',
        ],
      },
      {
        heading: '3. Live data is a demo feed',
        body: [
          'The live scores, overs, tournament standings, and player data on this site come from a simulated 8-team T20 match feed. They are for demonstration and entertainment only. Do not use them for betting or any decision where money is at risk.',
        ],
      },
      {
        heading: '4. Predictions and Fan Chat',
        body: [
          'Predictions are a free game. There is no money prize and no entry fee.',
          'Fan chat messages are public. Do not post private data about yourself or other people.',
        ],
      },
      {
        heading: '5. Our content',
        body: [
          'The site, its design and its software belong to Krikbuzz Live. You may not copy or resell them without our written permission.',
        ],
      },
      {
        heading: '6. Service changes',
        body: [
          'We can change or stop a part of the service at any time. We try to give notice when we can.',
        ],
      },
      {
        heading: '7. Limits',
        body: [
          'The service is provided as it is. To the extent the law allows, we are not liable for loss from using the site, from a broken feed, or from content that a user posts.',
        ],
      },
      {
        heading: '8. Questions',
        body: ['Write to ' + CONTACT + ' for any question about these terms.'],
      },
    ],
  },
  legal: {
    title: 'Legal',
    intro:
      'Legal notices for Krikbuzz Live: who we are, how to report a problem, and the limits of the service.',
    updated: '26 December 2026',
    blocks: [
      {
        heading: 'Who runs this site',
        body: ['Krikbuzz Live runs the match centre at this domain.'],
      },
      {
        heading: 'Report content or a problem',
        body: [
          'Write to ' + CONTACT + ' to report unlawful content, a copyright problem, or a security issue.',
          'Tell us the page, the time and what is wrong. We look at every report.',
        ],
      },
      {
        heading: 'Copyright & Logo Credits',
        body: [
          'Team names, crests, player names, and marks belong to their respective owners. We use them purely for a simulated demo tournament and claim no ownership over them.',
          'IPL team SVG logos displayed in Krikbuzz Live are credited to FootyLogos: https://www.footylogos.com/competition/indian-premier-league.',
        ],
      },
      {
        heading: 'No betting advice',
        body: [
          'Krikbuzz Live is not a betting service. Nothing on the site is a tip or advice for a bet. A demo feed can be wrong or out of date.',
        ],
      },
      {
        heading: 'Accessibility',
        body: [
          'We aim to meet WCAG 2.2 level AA. Write to ' + CONTACT + ' if a page blocks you.',
        ],
      },
      {
        heading: 'Law',
        body: ['These notices follow the laws that apply where the service is offered.'],
      },
    ],
  },
} satisfies Record<string, LegalDoc>;

export type LegalKey = keyof typeof LEGAL_DOCS;
