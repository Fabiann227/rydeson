import type { Dictionary } from './index';

/** English. Shape is enforced against the Indonesian dictionary. */
export const en: Dictionary = {
  meta: {
    home: {
      title: 'RYDESON Growth Agency — Technology solutions for business growth',
      description:
        'RYDESON helps businesses improve operations, strengthen their digital presence, and make data-driven decisions through software development, data solutions, automation, and IT consulting.',
    },
    about: {
      title: 'About — RYDESON',
      description:
        'The philosophy, approach, vision and mission behind RYDESON Growth Agency and how we help businesses grow through technology.',
    },
    services: {
      title: 'Services — RYDESON',
      description:
        'Digital development, data solutions, automation & AI, and IT consulting: the business problems we address and the outcomes we work toward.',
    },
    projects: {
      title: 'Application Catalog — RYDESON',
      description:
        'The catalog of applications developed by RYDESON, with their category, technology, and development status.',
    },
    contact: {
      title: 'Contact — RYDESON',
      description:
        'Tell RYDESON about your business needs. Send an inquiry through the form, or reach us by email or on Instagram.',
    },
    contactSent: {
      title: 'Message sent — RYDESON',
      description: 'We have received your message.',
    },
    notFound: {
      title: 'Page not found — RYDESON',
      description: 'The page you are looking for is not available.',
    },
  },

  nav: {
    primaryLabel: 'Primary navigation',
    footerLabel: 'Footer navigation',
    home: 'Home',
    about: 'About',
    services: 'Services',
    projects: 'Projects',
    contact: 'Contact',
    cta: 'Discuss your needs',
    openMenu: 'Open menu',
    closeMenu: 'Close menu',
    skip: 'Skip to main content',
    switchTo: 'Indonesia',
  },

  common: {
    viewDetails: 'View details',
    liveDemo: 'Live demo',
    demoUnavailable: 'Demo not yet available',
    allServices: 'All services',
    allProjects: 'View the full catalog',
    discuss: 'Discuss your needs',
    opensInNewTab: 'opens in a new tab',
  },

  home: {
    heroTitle: 'Software that fits how your business works.',
    heroLead:
      'RYDESON Growth Agency builds websites, applications, data systems and automation for business owners and managers, including small and medium businesses in Indonesia.',
    workTitle: 'Our work',
    workNote: 'Screens from our own applications. The data in them is fictional.',
    stepsTitle: 'How we work with you',
    // One short line per step of `approach` below, in the same order. The titles come from there.
    steps: [
      'You tell us how the business runs today and what slows it down.',
      'We write the plan and design the screens. You review both before we build.',
      'We build in small parts you can try and correct from the start.',
      'You get the system with documentation, a user guide and a maintenance plan.',
    ],

    tryTitle: 'Try it first. Then we can talk.',
    tryLead:
      'We show each application with its real development status. Use the small cashier on this page, or open the full Takar POS demo.',
    tryDemo: 'Open the full demo',
    tryFine:
      'The cashier on this page is a trimmed-down piece of Takar POS, with simulated data for a fictional shop, "Kopi Sudut Pagi".',

    kasir: {
      frameLabel: 'A miniature of the Takar POS checkout screen',
      appName: 'Takar POS',
      simulated: 'Simulated data',
      tip: 'Tap a product to add it to the order.',
      staticNote:
        'This panel is a static view of the Takar POS checkout screen. Open the demo to use it yourself.',
      add: (name: string) => `Add ${name} to the order`,
      orderLabel: 'Order',
      items: (n: number) => (n === 1 ? '1 item' : `${n} items`),
      emptyOrder: 'Nothing in the order yet. Tap one of the products.',
      line: (quantity: number, name: string) => `${quantity} × ${name}`,
      total: 'Total',
      pay: 'Pay',
      clear: 'Clear',
      saved: 'Sale saved',
      newOrder: 'New order',
    },

    servicesTitle: 'Four things we do for your business.',
    bento: {
      chartCaption:
        'Net sales over one week, simulated Takar POS data. The last day is still in progress.',
      chartAlt: (figures: string) =>
        `Bar chart of net sales over one week from simulated Takar POS data: ${figures}. The last day is still in progress, so its bar is drawn unfinished.`,
      flowSteps: [
        'A product’s stock falls below its threshold',
        'The system puts together the list that needs reordering',
        'The owner gets the summary, without checking item by item',
      ],
      flowCaption: 'An example of one automated flow.',
      questions: [
        'Build it, or use something that already exists?',
        'Which systems need to talk to each other?',
        'What should be done first?',
      ],
    },

    approach: [
      {
        title: 'Understand',
        body: 'We start with your business: how things run today, what gets in the way, and what you want to achieve. Technology is chosen once the problem is clear.',
      },
      {
        title: 'Design',
        body: 'Requirements become a specification, an architecture, and an interface design that you review before development begins.',
      },
      {
        title: 'Build',
        body: 'The system is developed in small increments that can be tried, tested, and corrected from the start.',
      },
      {
        title: 'Deliver & sustain',
        body: 'The result is handed over with documentation, user guidance, and a maintenance plan so it stays dependable.',
      },
    ],

    plannedTitle: 'Planned',

    talkTitle: 'Tell us what you need.',
    talkBody:
      'Describe where your business stands today and what you want to achieve. No technical terms required — turning it into a solution is our job.',

    ctaTitle: 'Have a need you would like to discuss?',
    ctaBody:
      'Tell us where your business stands today and what you hope to achieve. We will help map out a solution that makes sense.',
  },

  about: {
    title: 'Building growth, creating trust.',
    lead: 'RYDESON Growth Agency is a digital and technology solutions agency. We combine technology, engineering, and business understanding to build practical solutions that deliver measurable value.',

    philosophyLabel: 'Philosophy',
    philosophyTitle: 'Technology is the tool. Business growth is the goal.',
    philosophy: [
      'Many technology projects fail not because the code is poor, but because the problem was never clearly defined. So we always begin with the business: what it wants to achieve, what stands in the way, and what success will look like.',
      'We choose solutions that are practical and maintainable. A simple system used every day is worth more than a sophisticated one its users abandon.',
      'Trust is built through openness. We say what can and cannot be done, show progress as it is, and do not promise results we cannot stand behind.',
    ],

    visionLabel: 'Vision',
    vision:
      'To be the technology partner businesses trust to grow — known for solutions that are actually used and deliver results.',
    missionLabel: 'Mission',
    mission: [
      'Help businesses improve their operations with software that fits the job.',
      'Turn data into a basis for decisions that is easy to understand.',
      'Reduce repetitive work through automation and system integration.',
      'Give technology guidance that is honest and fits the client’s situation.',
    ],

    principlesLabel: 'Working principles',
    principlesTitle: 'What we hold to in every engagement.',
    principles: [
      {
        title: 'Problem first',
        body: 'We do not propose technology before understanding the problem. Our recommendation may well be simpler than you expected.',
      },
      {
        title: 'Measurable',
        body: 'Each solution is designed with agreed measures of success, so the result can be assessed rather than merely felt.',
      },
      {
        title: 'Tidy and maintainable',
        body: 'Structured code, complete documentation, and sensible architecture keep a system workable years later.',
      },
      {
        title: 'Secure from the start',
        body: 'Security and data protection are designed in from the beginning, not added once the system is finished.',
      },
      {
        title: 'Open',
        body: 'Progress, risks, and limitations are reported as they are. You always know where the work stands.',
      },
    ],

    logoLabel: 'Identity',
    logoTitle: 'The meaning behind the logo.',
    logoBody:
      'The RYDESON logo is a letter R formed from a folded ribbon. Each element stands for part of how we work.',
    logoMeanings: [
      { term: 'The initial R', meaning: 'RYDESON’s identity.' },
      { term: 'The fold', meaning: 'Flexible and adaptive to what each business needs.' },
      { term: 'Precision', meaning: 'Attention to detail and quality.' },
      { term: 'The glossy colour', meaning: 'Modern, with a strong impression.' },
    ],

    statusLabel: 'Where we are today',
    statusTitle: 'A portfolio built in the open.',
    statusBody:
      'RYDESON is building its application portfolio. Rather than making claims, we show the work: every application in the catalog is labelled with its real project type and development status, and a demo link appears only once the application can actually be tried.',
  },

  services: {
    title: 'Technology solutions that start from the business problem.',
    lead: 'Four complementary service areas. You can begin with a single need and expand as your business grows.',
    indexLabel: 'Service index',
    problemsLabel: 'Problems we address',
    offeringsLabel: 'What we do',
    outcomesLabel: 'Outcomes we work toward',
    processLabel: 'How we work',
    processTitle: 'The same process for every service.',
    ctaTitle: 'Not sure which service you need?',
    ctaBody:
      'That is fine. Describe the situation, and we will help identify the most sensible first step.',
  },

  projects: {
    title: 'Applications developed by RYDESON.',
    lead: 'Each entry lists its category, project type, technology, and development status. A demo link is shown only for applications that can already be tried.',
    stageLead: (n: number) =>
      `${n === 1 ? '1 application' : `${n} applications`}, one stage. Step through them all, including the ones still planned.`,
    stageLabel: 'Application spotlight',
    previous: 'Previous application',
    next: 'Next application',
    show: (name: string) => `Show ${name}`,
    position: (current: number, total: number) => `${current} of ${total}`,
    notBuilt: 'Not built yet. Screenshots are added once the application exists.',
    listTitle: 'Every application in one list',
    listApp: 'Application',
    listDemo: 'Demo',
    filterLabel: 'Filter by category',
    all: 'All',
    count: (n: number) => (n === 1 ? '1 application' : `${n} applications`),
    empty: 'There are no applications in this category yet.',
    listLabel: 'Application list',
    legendTitle: 'How to read the catalog',
    legendType: 'Project type',
    legendTypeItems: [
      { term: 'Concept', meaning: 'A demonstration application with simulated data.' },
      { term: 'Internal Product', meaning: 'Built and used by RYDESON itself.' },
      { term: 'Client Project', meaning: 'Built for a client and shown with their permission.' },
    ],
    legendStatus: 'Status',
    legendStatusItems: [
      { term: 'Planned', meaning: 'On the roadmap; development has not started.' },
      { term: 'In Development', meaning: 'Being built; no public demo yet.' },
      { term: 'Demo Available', meaning: 'A demo is deployed and verified.' },
      { term: 'Live', meaning: 'In real use.' },
    ],

    detail: {
      back: 'Back to the catalog',
      overview: 'Overview',
      category: 'Category',
      type: 'Project type',
      status: 'Status',
      stack: 'Technology',
      stackPlanned: 'Technology (planned)',
      updated: 'Updated',
      about: 'About the application',
      problems: 'Business problems solved',
      features: 'Key features',
      screenshots: 'Screenshots',
      noScreenshots:
        'Screenshots will be added once the application is built. We do not show mock-ups as if they were the product.',
      demoNotice: 'Demo note',
      demoVerified: (date: string) => `Demo last verified on ${date}.`,
      demoPending: 'A demo link will appear once the application is deployed and verified.',
      ctaTitle: 'Need a similar application for your business?',
      ctaBody: 'We can adapt the same approach to your processes and requirements.',
    },
  },

  contact: {
    title: 'Tell us what you need.',
    lead: 'Describe where your business stands today and what you want to achieve. No technical terms required — turning it into a solution is our job.',
    channelsTitle: 'Other channels',
    instagram: 'Instagram',
    email: 'Email',
    whatsapp: 'WhatsApp',
    address: 'Address',
    whatHappensTitle: 'After you send a message',
    whatHappens: [
      'We read your requirements and prepare follow-up questions where needed.',
      'We contact you at the email address you provided to arrange a discussion.',
      'After the discussion, you receive a proposed scope and next steps.',
    ],

    form: {
      title: 'Inquiry form',
      required: 'required',
      optional: 'optional',
      name: 'Name',
      email: 'Email',
      company: 'Company or business',
      service: 'Service of interest',
      serviceUnsure: 'Not sure yet / would like to discuss first',
      message: 'Tell us about your needs',
      messageHint:
        'For example: the process you want to improve, existing systems, and your timeline.',
      trap: 'Leave this field empty',
      submit: 'Send message',
      sending: 'Sending…',
      privacy:
        'Your details are used only to respond to this inquiry and are not shared with anyone else.',
      successTitle: 'We have received your message.',
      successBody: 'Thank you. We will contact you at the email address you provided.',
      errorTitle: 'Your message was not sent.',
      errors: {
        validation: 'Please check the marked fields and send again.',
        rate_limited: 'Too many attempts. Please try again in a few minutes.',
        delivery_not_configured:
          'The form cannot accept messages at the moment. Please reach us by email or on Instagram; both are listed on this page.',
        delivery_failed:
          'Something went wrong while sending. Please try again, or reach us by email or on Instagram.',
        network: 'The connection was lost. Check your network and send again.',
      },
      fieldErrors: {
        name: 'Enter your name.',
        email: 'Enter a valid email address.',
        company: 'The company name is too long.',
        service: 'Choose one of the listed services.',
        message: 'Describe your needs in at least 20 characters.',
      },
    },

    sent: {
      title: 'We have received your message.',
      body: 'Thank you for contacting RYDESON. We will be in touch at the email address you provided.',
      back: 'Back to home',
    },
  },

  notFound: {
    title: 'Page not found.',
    body: 'The address you opened is not available or has moved.',
    back: 'Back to home',
  },

  float: {
    backToTop: 'Back to top',
    contactLabel: 'Contact options',
    openContact: 'Open contact options',
    closeContact: 'Close contact options',
    instagram: 'Instagram',
    whatsapp: 'WhatsApp',
    email: 'Email',
  },

  footer: {
    description:
      'A digital and technology solutions agency: software development, data solutions, automation, and IT consulting.',
    sitemap: 'Pages',
    services: 'Services',
    connect: 'Connect',
    rights: 'All rights reserved.',
    pauseMotion: 'Pause animation',
  },
};
