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
    menu: 'Menu',
    close: 'Close',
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
    heroTitle: 'We build the software',
    heroTitleAccent: 'your business runs on',
    heroLead:
      'RYDESON Growth Agency designs, builds and maintains websites, apps, data systems and automation for businesses in Indonesia.',
    heroServices: 'See our services',

    stack: {
      label: 'Layers of one system',
      layers: [
        {
          name: 'Website',
          note: 'for customers',
          say: 'A customer places an order on the website.',
        },
        { name: 'Web app', note: 'for your team', say: 'Your team sees it on the order list.' },
        {
          name: 'Automation',
          note: 'runs by itself',
          say: 'The invoice goes out and stock is updated.',
        },
        { name: 'Data', note: 'for decisions', say: 'The sales report already includes it.' },
      ],
    },

    marqueeLabel: 'What we can build',
    marquee: [
      'Company websites',
      'Online ordering',
      'Booking systems',
      'Cashier applications',
      'Stock tracking',
      'Sales dashboards',
      'Data collection',
      'Invoice automation',
      'Approval workflows',
      'Client portals',
      'Document reminders',
      'System integration',
    ],

    consoleTitle: 'See how we build it',
    consoleLead: 'Pick an example and follow it from plan to result.',
    console: {
      examplesLabel: 'Examples',
      tryLabel: 'Try',
      viewLabel: 'View',
      views: ['Plan', 'Wireframe', 'Result'],
      build: 'Build it',
      building: 'Building…',
      steps: ['Understand', 'Design', 'Build', 'Deliver'],
      stepDone: 'done',
      stepCurrent: 'in progress',
      progress: [
        'Asking the right questions',
        'Drawing the screens',
        'Building the first version',
        'Handing it over',
      ],
      ready: 'Ready to hand over',
      needsLabel: 'What it needs to do',
      firstLabel: 'What comes first',
      footnote: 'Example project with fictional data',
      examples: [
        {
          name: 'Website',
          prompt: 'A website where people can order from my coffee shop',
          steps: [
            'Orders come in by chat',
            'Menu, cart and pickup on one page',
            'Linked to the stock list',
            'User guide and maintenance plan',
          ],
          needs: [
            'Show the menu with prices',
            'Take orders and pickup times',
            'Work well on a phone',
          ],
          first: 'Menu and ordering first. Loyalty points can wait.',
          wireLabel: 'Wireframe of the example website',
          resultLabel: 'Finished example website',
        },
        {
          name: 'Web app',
          prompt: 'One place for my team to track every order',
          steps: [
            'Orders sit in three group chats',
            'One list, with a clear status',
            'Each role sees what it needs',
            'Training notes for the team',
          ],
          needs: [
            'Record orders from every channel',
            'Show who is handling what',
            'Flag unpaid orders',
          ],
          first: 'Order list and status first. Reports come next.',
          wireLabel: 'Wireframe of the example web app',
          resultLabel: 'Finished example web app',
        },
        {
          name: 'Dashboard',
          prompt: 'Daily sales from all four branches, without Excel',
          steps: [
            'Each branch sends its own file',
            'Agree which numbers matter',
            'Data refreshes by itself',
            'Definitions written down',
          ],
          needs: [
            'Collect sales from four branches',
            'Compare days and branches',
            'Warn when stock runs low',
          ],
          first: 'Net sales and stock first. Forecasts can wait.',
          wireLabel: 'Wireframe of the example dashboard',
          resultLabel: 'Finished example dashboard',
        },
        {
          name: 'Automation',
          prompt: 'Send the invoice and update the stock by itself',
          steps: [
            'The same data is typed three times',
            'Map each step before we automate',
            'Test with real orders',
            'A log you can check',
          ],
          needs: [
            'Start when an order comes in',
            'Send the invoice to the customer',
            'Tell the warehouse what to pack',
          ],
          first: 'Invoices first. Delivery updates come next.',
          wireLabel: 'Wireframe of the example automation',
          resultLabel: 'Finished example automation',
        },
      ],
    },

    drawings: {
      website: {
        brand: 'Sudut Pagi',
        nav: ['Menu', 'Our beans', 'Visit us'],
        order: 'Order online',
        headline: ['Coffee for', 'slow mornings.'],
        sub: ['Freshly roasted, brewed to order,', 'ready for pickup in ten minutes.'],
        menu: 'See the menu',
      },
      webApp: {
        brand: 'Your system',
        nav: ['Orders', 'Products', 'Stock', 'Customers', 'Reports'],
        title: 'Orders',
        action: 'New order',
        search: 'Search',
        columns: ['Order', 'Customer', 'Total', 'Status'],
        rows: [
          { cells: ['#1042', 'Rina', 'Rp184,000'], status: 'Packed' },
          { cells: ['#1041', 'Dimas', 'Rp96,000'], status: 'Packing' },
          { cells: ['#1040', 'Toko Melati', 'Rp1,240,000'], status: 'Shipped' },
          { cells: ['#1039', 'Ayu', 'Rp72,000'], status: 'Unpaid' },
          { cells: ['#1038', 'Bagas', 'Rp310,000'], status: 'Shipped' },
          { cells: ['#1037', 'Kantin Lestari', 'Rp865,000'], status: 'Packing' },
        ],
        detail: {
          title: 'Order #1041',
          sub: 'Dimas',
          checks: ['Batik shirt, L', 'Tote bag'],
          activityLabel: 'Activity',
          activity: [
            { title: 'Updated', when: '2 minutes ago' },
            { title: 'Assigned to Sari', when: 'This morning' },
            { title: 'Created', when: 'Yesterday' },
          ],
          action: 'Print label',
        },
      },
      dashboard: {
        title: 'Business overview',
        range: 'Last 30 days',
        figures: [
          { label: 'Net sales', value: 'Rp248 m', before: 'Rp221 m last month' },
          { label: 'Orders', value: '3,120', before: '2,870 last month' },
          { label: 'Average order', value: 'Rp79,500', before: 'Rp77,000 last month' },
          { label: 'Low stock items', value: '7', before: '12 last month' },
        ],
        chart: 'Net sales per day',
        axis: ['1 Dec', '10 Dec', '20 Dec', '30 Dec'],
        branchesTitle: 'Sales by branch',
        branches: [
          { name: 'Dago', value: 'Rp84 m' },
          { name: 'Setiabudi', value: 'Rp69 m' },
          { name: 'Buah Batu', value: 'Rp55 m' },
          { name: 'Cimahi', value: 'Rp40 m' },
        ],
      },
      flow: {
        title: 'New order workflow',
        status: 'Active',
        steps: [
          { kind: 'When', title: 'An order comes in', note: 'Website, app or chat form' },
          { kind: 'Check', title: 'Is it in stock?', note: 'Reads your stock list' },
          { kind: 'Then', title: 'Create the invoice', note: 'Sent to the customer by email' },
          { kind: 'Then', title: 'Reserve the stock', note: 'Quantities update in every channel' },
          { kind: 'Then', title: 'Tell the warehouse', note: 'A packing task with the address' },
        ],
        runs: {
          title: 'Recent runs',
          items: ['Order #1042', 'Order #1041', 'Order #1040'],
          length: '4 steps',
          status: 'Completed',
        },
      },
      roadmap: {
        title: 'Technology roadmap',
        sub: 'What to do first, and what can wait',
        months: ['Month 1', 'Month 2', 'Month 3', 'Month 4', 'Month 5', 'Month 6'],
        rows: [
          { title: 'Tidy up the data', note: 'One product and customer list', tag: 'Start here' },
          { title: 'Online ordering', note: 'Website linked to stock', tag: 'Next' },
          { title: 'Reports', note: 'Sales and stock dashboard', tag: 'Next' },
          { title: 'Automatic invoices', note: 'From order to payment', tag: 'Later' },
          { title: 'Mobile app', note: 'Only if customers ask for it', tag: 'Later' },
        ],
      },
    },

    changesTitle: 'What changes for you',
    changesBefore: 'Today',
    changesAfter: 'With a system built for you',
    changes: [
      {
        before: 'Stock lives in three spreadsheets',
        after: 'One stock list, updated by every sale',
      },
      {
        before: 'Reports take days to put together',
        after: 'Numbers are ready when you open the page',
      },
      {
        before: 'The same data is typed again and again',
        after: 'Entered once, used everywhere',
      },
      {
        before: 'Only one person knows how it works',
        after: 'Documented, with a guide for your team',
      },
    ],

    servicesTitle: 'What we do',
    servicesLead: 'Four services that work alone or together. Start with the one you need.',
    serviceLink: (name: string) => `See ${name}`,
    serviceDrawing: (name: string) => `Example of ${name}`,
    fictional: 'Fictional data',

    useCasesTitle: 'Built for how you work',
    useCasesLead: 'The same skills, applied to very different days.',
    useCases: {
      label: 'Industries',
      situation: 'The situation',
      build: 'What we build',
      aim: 'The aim',
      fictional: 'Fictional data',
      drawing: 'Example screen',
      items: [
        {
          name: 'Retail and food',
          situation: 'Every branch keeps its own numbers.',
          build: ['Cashier application', 'Stock tracking', 'Owner dashboard'],
          aim: 'See sales and stock from every branch in one place.',
          screen: 'Example system for retail and food',
        },
        {
          name: 'Clinics and services',
          situation: 'Bookings arrive by chat and get missed.',
          build: ['Booking website', 'Appointment system', 'Automatic reminders'],
          aim: 'A clear schedule, with fewer forgotten visits.',
          screen: 'Example system for clinics and services',
        },
        {
          name: 'Logistics and fleet',
          situation: 'Jobs and permits are scattered across group chats.',
          build: ['Shipment tracker', 'Document reminders', 'Operations dashboard'],
          aim: 'Know where every job stands without calling around.',
          screen: 'Example system for logistics and fleet',
        },
        {
          name: 'Professional services',
          situation: 'Projects and invoices are tracked by hand.',
          build: ['Client portal', 'Project tracker', 'Invoice automation'],
          aim: 'More time for clients, less for admin.',
          screen: 'Example system for professional services',
        },
      ],
      clinic: {
        brand: 'Your system',
        nav: ['Today', 'Calendar', 'Patients', 'Staff', 'Billing'],
        title: 'Appointments',
        action: 'Add booking',
        search: 'Search',
        columns: ['Time', 'Patient', 'Service', 'Status'],
        rows: [
          { cells: ['09:00', 'Sinta', 'Check-up'], status: 'Arrived' },
          { cells: ['09:30', 'Hadi', 'Dental'], status: 'Next' },
          { cells: ['10:15', 'Maya', 'Follow-up'], status: 'Booked' },
          { cells: ['11:00', 'Yusuf', 'Check-up'], status: 'Booked' },
          { cells: ['13:00', 'Lina', 'Dental'], status: 'Unconfirmed' },
          { cells: ['13:30', 'Rafi', 'Check-up'], status: 'Booked' },
        ],
        detail: {
          title: '09:30, Dental',
          sub: 'Hadi',
          checks: ['Reminder sent', 'Second visit'],
          activityLabel: 'Activity',
          activity: [
            { title: 'Updated', when: '2 minutes ago' },
            { title: 'Assigned to Sari', when: 'This morning' },
            { title: 'Created', when: 'Yesterday' },
          ],
          action: 'Check in',
        },
      },
      professional: {
        brand: 'Your system',
        nav: ['Projects', 'Clients', 'Invoices', 'Time', 'Reports'],
        title: 'Projects',
        action: 'New project',
        search: 'Search',
        columns: ['Project', 'Client', 'Due', 'Status'],
        rows: [
          { cells: ['Office fit-out', 'Client A', '12 Jan'], status: 'On track' },
          { cells: ['Tax filing 2026', 'Client B', '20 Jan'], status: 'On track' },
          { cells: ['Site survey', 'Client C', '9 Jan'], status: 'Needs review' },
          { cells: ['Annual audit', 'Client D', '28 Feb'], status: 'Planned' },
          { cells: ['Brand guide', 'Client E', '16 Jan'], status: 'On track' },
          { cells: ['Contract draft', 'Client F', '8 Jan'], status: 'Needs review' },
        ],
        detail: {
          title: 'Site survey',
          sub: 'Client C',
          checks: ['Report uploaded', 'Invoice drafted'],
          activityLabel: 'Activity',
          activity: [
            { title: 'Updated', when: '2 minutes ago' },
            { title: 'Assigned to Sari', when: 'This morning' },
            { title: 'Created', when: 'Yesterday' },
          ],
          action: 'Send invoice',
        },
      },
    },

    processTitle: 'How a project runs',
    processLead: 'You see something real at every step.',
    processReceive: 'You receive',
    process: [
      {
        title: 'Understand',
        body: 'You tell us how the business runs and what slows it down.',
        receive: 'A short written summary',
      },
      {
        title: 'Design',
        body: 'We plan the work and draw every screen for you to review.',
        receive: 'The plan and the screens',
      },
      {
        title: 'Build',
        body: 'We build in small parts that you can try early.',
        receive: 'A version you can click',
      },
      {
        title: 'Deliver & sustain',
        body: 'We hand over the system and keep it healthy.',
        receive: 'User guide and maintenance plan',
      },
    ],

    faqTitle: 'Common questions',
    faq: [
      {
        question: 'Do I need to know technical terms?',
        answer:
          'No. Describe how your business works today and what you want to change. Turning that into a solution is our job.',
      },
      {
        question: 'Can we start with something small?',
        answer: 'Yes. You can begin with a single need and expand as your business grows.',
      },
      {
        question: 'What if we already have a system?',
        answer: 'We can connect it, improve it, or tell you honestly that it is fine as it is.',
      },
    ],
    faqWork: {
      question: 'Can I see something you have built?',
      before: 'Yes. Our ',
      link: 'application catalog',
      after:
        ' shows our own applications with their real status, and some have a demo you can open.',
    },

    ctaTitle: 'Have a need you would like to discuss?',
    ctaBody:
      'Tell us where your business stands today and what you hope to achieve. We will help map out a solution that makes sense.',
  },

  about: {
    title: 'Building growth, creating trust.',
    lead: 'RYDESON Growth Agency combines technology, engineering and business understanding.',

    philosophyTitle: 'Technology is the tool. Business growth is the goal.',
    // Three short statements, one per line of the philosophy.
    philosophy: [
      'We define the problem before we choose the technology.',
      'We build simple systems that your team will use every day.',
      'We tell you what we do, why, and what cannot be done.',
    ],

    visionLabel: 'Vision',
    vision:
      'To be the technology partner businesses trust, known for solutions that are actually used.',
    missionLabel: 'Mission',
    mission: [
      {
        title: 'Better operations',
        body: 'Help businesses improve their operations with software that fits the job.',
      },
      {
        title: 'Data for decisions',
        body: 'Turn data into a basis for decisions that is easy to understand.',
      },
      {
        title: 'Less repetitive work',
        body: 'Reduce repetitive work through automation and system integration.',
      },
      {
        title: 'Honest guidance',
        body: 'Give technology guidance that is honest and fits the client’s situation.',
      },
    ],

    principlesTitle: 'What we hold to in every engagement.',
    principles: [
      { title: 'Problem first', body: 'The answer may be simpler than you expected.' },
      { title: 'Measurable', body: 'We agree on what success looks like first.' },
      { title: 'Tidy and maintainable', body: 'Documented, so it still works years later.' },
      { title: 'Secure from the start', body: 'Protection is designed in, not added on.' },
      { title: 'Open', body: 'You always know where the work stands.' },
    ],

    logoTitle: 'The meaning behind the logo.',
    logoBody:
      'The RYDESON logo is a letter R formed from a folded ribbon. Each element stands for part of how we work.',
    logoAlt: 'The RYDESON mark: a letter R formed from a folded ribbon.',
    logoMeanings: [
      { term: 'The initial R', meaning: 'RYDESON’s identity.' },
      { term: 'The fold', meaning: 'Flexible and adaptive to what each business needs.' },
      { term: 'Precision', meaning: 'Attention to detail and quality.' },
      { term: 'The glossy colour', meaning: 'Modern, with a strong impression.' },
    ],

    statusTitle: 'A portfolio built in the open.',
    statusBody:
      'RYDESON is still building its application portfolio, so we show the work as it stands. Every catalog entry carries its real type and status, and a demo link appears only once it has been verified.',
    statusListLabel: 'Applications in the catalog, with their status',
  },

  services: {
    title: 'Software, data and automation, from one team.',
    lead: 'Begin with a single need and expand as your business grows.',
    indexLabel: 'Service index',
    outcomesLabel: 'Outcomes we work toward',
    offeringsLabel: 'What we do',
    useCasesTitle: 'Built for how you work',
    processTitle: 'The same process for every service',
    processReceives: 'You receive',
    process: [
      {
        title: 'Understand',
        body: 'You tell us how the business runs and what slows it down.',
        receives: 'A short written summary',
      },
      {
        title: 'Design',
        body: 'We plan the work and draw every screen for you to review.',
        receives: 'The plan and the screens',
      },
      {
        title: 'Build',
        body: 'We build in small parts that you can try early.',
        receives: 'A version you can click',
      },
      {
        title: 'Deliver & sustain',
        body: 'We hand over the system and keep it healthy.',
        receives: 'User guide and maintenance plan',
      },
    ],
    ctaTitle: 'Not sure which service you need?',
    ctaBody:
      'That is fine. Describe the situation, and we will help identify the most sensible first step.',

    drawings: {
      fictional: 'Fictional data',
      website: {
        label: 'Example website with fictional data',
        brand: 'Sudut Pagi',
        nav: ['Menu', 'Our beans', 'Visit us'],
        order: 'Order online',
        headline: ['Coffee for', 'slow mornings.'],
        body: ['Freshly roasted, brewed to order,', 'ready for pickup in ten minutes.'],
        action: 'See the menu',
        products: [
          { name: 'Croissant mentega', price: 'Rp18.000' },
          { name: 'Es kopi gula aren', price: 'Rp20.000' },
          { name: 'Matcha latte', price: 'Rp26.000' },
          { name: 'Es lemon tea', price: 'Rp14.000' },
        ],
      },
      dashboard: {
        label: 'Example dashboard with fictional data',
        title: 'Business overview',
        range: 'Last 30 days',
        figures: [
          { label: 'Net sales', value: 'Rp248 m', before: 'Rp221 m last month' },
          { label: 'Orders', value: '3.120', before: '2.870 last month' },
          { label: 'Average order', value: 'Rp79.500', before: 'Rp77.000 last month' },
          { label: 'Low stock items', value: '7', before: '12 last month' },
        ],
        chartTitle: 'Net sales per day',
        axis: ['1 Dec', '10 Dec', '20 Dec', '30 Dec'],
        branchesTitle: 'Sales by branch',
        branches: [
          { name: 'Dago', value: 'Rp84 m' },
          { name: 'Setiabudi', value: 'Rp69 m' },
          { name: 'Buah Batu', value: 'Rp55 m' },
          { name: 'Cimahi', value: 'Rp40 m' },
        ],
      },
      workflow: {
        label: 'Example workflow with fictional data',
        title: 'New order workflow',
        status: 'Active',
        trigger: { label: 'When', title: 'An order comes in', note: 'Website, app or chat form' },
        check: { label: 'Check', title: 'Is it in stock?', note: 'Reads your stock list' },
        thenLabel: 'Then',
        actions: [
          { title: 'Create the invoice', note: 'Sent to the customer by email' },
          { title: 'Reserve the stock', note: 'Quantities update in every channel' },
          { title: 'Tell the warehouse', note: 'A packing task with the address' },
        ],
        runsTitle: 'Recent runs',
        run: (n: number) => `Order #${n}`,
        steps: '4 steps',
        done: 'Completed',
      },
      roadmap: {
        label: 'Example roadmap with fictional data',
        title: 'Technology roadmap',
        subtitle: 'What to do first, and what can wait',
        month: (n: number) => `Month ${n}`,
        span: (from: number, to: number) => `Month ${from} to ${to}`,
        stages: { start: 'Start here', next: 'Next', later: 'Later' },
        items: [
          { title: 'Tidy up the data', note: 'One product and customer list' },
          { title: 'Online ordering', note: 'Website linked to stock' },
          { title: 'Reports', note: 'Sales and stock dashboard' },
          { title: 'Automatic invoices', note: 'From order to payment' },
          { title: 'Mobile app', note: 'Only if customers ask for it' },
        ],
      },
    },
  },

  projects: {
    title: 'Applications developed by RYDESON.',
    intro: (n: number, planned: number) =>
      `${n === 1 ? '1 application' : `${n} applications`}${
        planned === 0
          ? ''
          : planned === 1
            ? ', including the one still planned'
            : ', including the ones still planned'
      }.`,
    browserTitle: 'Built applications',
    browserPick: 'Choose an application',
    screensLabel: 'Screens',
    forApp: (name: string) => ` of ${name}`,
    listTitle: 'Every application in one list',
    lead: 'Each entry lists its category, project type, and development status. A demo link is shown only for applications that can already be tried.',
    listApp: 'Application',
    listDemo: 'Demo',
    filterCategory: 'Filter by category',
    filterType: 'Filter by project type',
    filterStatus: 'Filter by status',
    all: 'All',
    categoryShort: {
      'corporate-websites': 'Corporate',
      'marketplace-ecommerce': 'Marketplace',
      'business-management-pos': 'Business Mgmt & POS',
      'data-analytics': 'Data',
      'automation-ai': 'Automation',
      'custom-web-apps': 'Custom',
    },
    count: (n: number) => (n === 1 ? '1 application' : `${n} applications`),
    empty: 'No application matches these filters yet.',
    emptyHint: 'Set each filter back to All to see the whole catalog.',
    reset: (n: number) => `Show all ${n} applications`,
    listLabel: 'Application list',
    legendTitle: 'How to read the catalog',
    legendType: 'Project type',
    typeMeaning: {
      concept: 'A demonstration application with simulated data.',
      'internal-product': 'Built and used by RYDESON itself.',
      'client-project': 'Built for a client and shown with their permission.',
    },
    legendStatus: 'Status',
    statusMeaning: {
      planned: 'On the roadmap. Development has not started.',
      'in-development': 'Being built. A prototype may already be open to try.',
      'demo-available': 'A demo is deployed and verified.',
      live: 'In real use.',
      archived: 'No longer being developed.',
    },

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
      noScreenshotsThisSite:
        'No screenshots yet. This application is the website you are using now.',
      noScreenshotsYet: 'No screenshots have been published yet.',
      fictional: 'Fictional data',
      demoNotice: 'Demo note',
      demoVerified: (date: string) => `Demo last verified on ${date}.`,
      demoPending: 'A demo link will appear once the application is deployed and verified.',
      ctaTitle: 'Need a similar application for your business?',
      ctaBody: 'We can adapt the same approach to your processes and requirements.',
    },

    cashier: {
      title: 'Try the checkout',
      note: (app: string) =>
        `A trimmed-down piece of ${app}, with simulated data for a fictional shop, Kopi Sudut Pagi.`,
      frameLabel: (app: string) => `A working miniature of the ${app} checkout screen`,
      simulated: 'Simulated data',
      staticNote: (app: string) =>
        `This panel is a static view of the ${app} checkout screen. Open the demo to use it yourself.`,
      tip: 'Tap a product to add it to the order.',
      add: (name: string, price: string) => `Add ${name} to the order, ${price}`,
      order: 'Order',
      items: (n: number) => (n === 1 ? '1 item' : `${n} items`),
      empty: 'Nothing in the order yet. Tap one of the products.',
      line: (quantity: number, name: string) => `${quantity} × ${name}`,
      total: 'Total',
      pay: 'Pay',
      clear: 'Clear',
      saved: 'Sale saved',
      newOrder: 'New order',
      added: (name: string) => `${name} added.`,
      summary: (count: string, total: string) => `${count} in the order, total ${total}.`,
      limit: (name: string, max: number) => `${name}: at most ${max} per order.`,
      paid: (total: string) => `Sale saved, ${total}.`,
      cleared: 'Order cleared.',
      fresh: 'New order started. The order is empty.',
    },
  },

  contact: {
    title: 'Tell us what you need.',
    lead: 'Your business today, and what you want to change. No technical terms required.',
    channelsTitle: 'Other channels',
    instagram: 'Instagram',
    email: 'Email',
    whatsapp: 'WhatsApp',
    address: 'Address',
    whatHappensTitle: 'After you send a message',
    whatHappens: [
      'We read your message and prepare questions.',
      'We email you to arrange a discussion.',
      'You receive a proposed scope and next steps.',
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

    // The page a send that could not be delivered leads to; its headline is form.errorTitle.
    notSent: {
      metaTitle: 'Message not sent — RYDESON',
      metaDescription: 'Your message was not sent. Reach RYDESON by email or on Instagram.',
      body: 'The form cannot accept messages at the moment. Please reach us by email or on Instagram.',
      back: 'Back to contact',
    },
  },

  notFound: {
    title: 'Page not found.',
    body: 'The address you opened is not available or has moved.',
    back: 'Back to home',
  },

  footer: {
    description:
      'A digital and technology solutions agency: software development, data solutions, automation, and IT consulting.',
    sitemap: 'Pages',
    services: 'Services',
    connect: 'Connect',
    rights: 'All rights reserved.',
    pauseMotion: 'Pause animation',
    playMotion: 'Play animation',
    backToTop: 'Back to top',
  },
};
