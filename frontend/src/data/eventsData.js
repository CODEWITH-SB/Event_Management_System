export const INITIAL_EVENTS = [
  {
    id: 1,
    title: 'Annual University Tech Symposium 2026',
    category: 'Technical',
    status: 'Upcoming',
    date: '2026-12-18',
    time: '09:30 AM - 04:30 PM',
    venue: 'Main Auditorium, Block A',
    organizer: 'Department of Computer Science & Engineering',
    capacity: 250,
    registeredCount: 198,
    featured: true,
    bannerColor: '#1e3a8a',
    shortDescription:
      'Keynote talks, student research showcases, and industry panels on AI systems, cloud engineering, and modern databases.',
    description:
      'Join faculty members, alumni engineers, and fellow students for our flagship technical symposium. The full-day program covers distributed database internals, applied machine learning, and career Q&A sessions with engineering leaders.',
    schedule: [
      { time: '09:30 AM', activity: 'Check-in & Welcome Kit Distribution' },
      { time: '10:15 AM', activity: 'Opening Keynote: Scalable Data Systems' },
      { time: '01:00 PM', activity: 'Lunch & Student Poster Exhibition' },
      { time: '02:30 PM', activity: 'Panel Discussion & Closing Awards' },
    ],
  },
  {
    id: 2,
    title: 'Hands-On MySQL & REST API Workshop',
    category: 'Workshop',
    status: 'Upcoming',
    date: '2026-12-21',
    time: '02:00 PM - 05:30 PM',
    venue: 'Database Lab 302, Innovation Wing',
    organizer: 'ACM Student Chapter',
    capacity: 60,
    registeredCount: 48,
    featured: true,
    bannerColor: '#0d9488',
    shortDescription:
      'Practical lab session on relational schema normalization, indexing, and designing clean Node.js + Express REST APIs.',
    description:
      'Designed specifically for DBMS and software engineering students, this hands-on workshop walks through entity-relationship modeling, foreign-key constraints, query optimization, and connecting frontend apps to Express endpoints.',
    schedule: [
      { time: '02:00 PM', activity: 'ER Modeling & Normalization Recap' },
      { time: '03:15 PM', activity: 'Indexing & Join Performance Lab' },
      { time: '04:15 PM', activity: 'Structuring Express.js Controllers & Routes' },
    ],
  },
  {
    id: 3,
    title: '24-Hour Campus Hackathon: Smart Campus',
    category: 'Competition',
    status: 'Ongoing',
    date: '2026-12-05',
    time: '10:00 AM (24 Hours)',
    venue: 'Central Innovation Hub',
    organizer: 'University IEEE & Robotics Society',
    capacity: 120,
    registeredCount: 112,
    featured: true,
    bannerColor: '#4338ca',
    shortDescription:
      'Teams of 2–4 students collaborate over 24 hours to build practical campus automation and sustainability prototypes.',
    description:
      'Build working web, mobile, or hardware solutions addressing campus accessibility, energy tracking, and student services. Mentors from local tech startups will provide technical guidance throughout the night.',
    schedule: [
      { time: '10:00 AM', activity: 'Problem Statements & Team Lock-in' },
      { time: '06:00 PM', activity: 'Checkpoint 1 Mentor Review' },
      { time: '09:00 AM', activity: 'Final Demos & Jury Evaluation' },
    ],
  },
  {
    id: 4,
    title: 'Winter Cultural & Arts Festival',
    category: 'Cultural',
    status: 'Upcoming',
    date: '2026-12-27',
    time: '04:00 PM - 09:30 PM',
    venue: 'Open-Air Amphitheater',
    organizer: 'Student Cultural Council',
    capacity: 400,
    registeredCount: 315,
    featured: false,
    bannerColor: '#b45309',
    shortDescription:
      'An evening of live student bands, classical dance, photography exhibits, and campus food stalls.',
    description:
      'Celebrate campus creativity at the annual Winter Cultural Festival. Enjoy curated performances from university clubs, an art gallery walk, and community booths hosted by student organizations.',
    schedule: [
      { time: '04:00 PM', activity: 'Art & Photography Gallery Opens' },
      { time: '05:30 PM', activity: 'Drama & Acoustic Performances' },
      { time: '07:30 PM', activity: 'Main Stage Band Showcase' },
    ],
  },
  {
    id: 5,
    title: 'Spring Internship & Career Fair',
    category: 'Career',
    status: 'Upcoming',
    date: '2027-01-10',
    time: '10:00 AM - 04:00 PM',
    venue: 'University Sports & Exhibition Hall',
    organizer: 'Office of Career Services',
    capacity: 350,
    registeredCount: 224,
    featured: false,
    bannerColor: '#0369a1',
    shortDescription:
      'Connect with 35+ hiring partners for summer internships, graduate trainee roles, and on-spot portfolio reviews.',
    description:
      'Bring copies of your resume and project links to meet recruiters from software, fintech, telecommunications, and engineering organizations. Resume clinics run continuously in Booth Zone B.',
    schedule: [
      { time: '10:00 AM', activity: 'Employer Booths Open' },
      { time: '12:30 PM', activity: 'Resume & LinkedIn Clinic' },
      { time: '02:00 PM', activity: 'On-Campus Screening Interviews' },
    ],
  },
  {
    id: 6,
    title: 'Robotics & Embedded Systems Expo',
    category: 'Technical',
    status: 'Completed',
    date: '2026-11-22',
    time: '11:00 AM - 05:00 PM',
    venue: 'Engineering Atrium, Block C',
    organizer: 'Mechatronics Club',
    capacity: 180,
    registeredCount: 180,
    featured: false,
    bannerColor: '#334155',
    shortDescription:
      'Live demonstrations of autonomous line-following bots, drone telemetry, and IoT smart agriculture sensors.',
    description:
      'Senior capstone teams and freshman makers showcased 28 hardware prototypes tested live in front of faculty judges and visiting school students.',
    schedule: [
      { time: '11:00 AM', activity: 'Autonomous Bot Arena Trials' },
      { time: '02:00 PM', activity: 'IoT Telemetry Live Demo' },
      { time: '04:30 PM', activity: 'Best Prototype Awards' },
    ],
  },
];

export const EVENT_CATEGORIES = ['All', 'Technical', 'Workshop', 'Competition', 'Cultural', 'Career'];
export const EVENT_STATUSES = ['All', 'Upcoming', 'Ongoing', 'Completed'];
