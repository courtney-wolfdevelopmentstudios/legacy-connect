import { storage } from "./storage";
import { hashPassword } from "./auth";
import { db } from "./db";
import { organizations } from "@shared/schema";

export async function seedDatabase() {
  const existingOrgs = await storage.getAllOrganizations();
  if (existingOrgs.length > 0) return;

  const org = await storage.createOrganization({
    name: "Alpha Beta Gamma Engineering Society",
    slug: "alpha-beta-gamma",
    description: "A premier engineering honor society dedicated to fostering excellence, leadership, and community service among engineering students and alumni.",
    logo: null,
    primaryColor: "#3B82F6",
    secondaryColor: "#1E40AF",
    tier: "professional",
    isActive: true,
  });

  const hashedPassword = await hashPassword("password123");

  const users = [
    {
      username: "jthompson",
      password: hashedPassword,
      email: "james.thompson@university.edu",
      firstName: "James",
      lastName: "Thompson",
      avatar: null,
      bio: "President of Alpha Beta Gamma. Passionate about mechanical engineering and mentoring the next generation of engineers.",
      title: "Chapter President",
      major: "Mechanical Engineering",
      graduationYear: 2023,
      role: "admin",
      status: "alumni",
      organizationId: org.id,
      isMentorAvailable: true,
      pronouns: "he/him",
      location: "Austin, TX",
      experience: [
        { title: "Mechanical Engineer", company: "Tesla", startDate: "2023-06", endDate: "", description: "Designing next-generation battery systems", current: true },
        { title: "Engineering Intern", company: "Boeing", startDate: "2022-05", endDate: "2022-08", description: "Worked on structural analysis for commercial aircraft", current: false },
      ],
      socials: { linkedin: "linkedin.com/in/jamesthompson", github: "github.com/jthompson" },
    },
    {
      username: "mwilliams",
      password: hashedPassword,
      email: "maya.williams@university.edu",
      firstName: "Maya",
      lastName: "Williams",
      avatar: null,
      bio: "Vice President and aspiring software architect. Building bridges between technology and community.",
      title: "Vice President",
      major: "Computer Science",
      graduationYear: 2024,
      role: "contributor",
      status: "student",
      organizationId: org.id,
      isMentorAvailable: true,
      pronouns: "she/her",
      location: "Austin, TX",
      experience: [
        { title: "Software Engineering Intern", company: "Google", startDate: "2023-06", endDate: "2023-09", description: "Full-stack development on Cloud Platform tools", current: false },
      ],
      socials: { linkedin: "linkedin.com/in/mayawilliams", github: "github.com/mwilliams", twitter: "twitter.com/mayaw" },
    },
    {
      username: "dchen",
      password: hashedPassword,
      email: "david.chen@university.edu",
      firstName: "David",
      lastName: "Chen",
      avatar: null,
      bio: "Treasurer with a passion for electrical engineering and renewable energy solutions.",
      title: "Treasurer",
      major: "Electrical Engineering",
      graduationYear: 2025,
      role: "contributor",
      status: "student",
      organizationId: org.id,
      isMentorAvailable: false,
      pronouns: "he/him",
      location: "Austin, TX",
      experience: [
        { title: "Research Assistant", company: "University EE Lab", startDate: "2023-01", endDate: "", description: "Solar cell efficiency research", current: true },
      ],
      socials: { linkedin: "linkedin.com/in/davidchen" },
    },
    {
      username: "arobinson",
      password: hashedPassword,
      email: "aisha.robinson@alumni.edu",
      firstName: "Aisha",
      lastName: "Robinson",
      avatar: null,
      bio: "Senior Data Scientist at Meta. Proud alumni and active mentor. Let me help you navigate your career in tech.",
      title: "Senior Data Scientist",
      major: "Computer Engineering",
      graduationYear: 2019,
      role: "contributor",
      status: "alumni",
      organizationId: org.id,
      isMentorAvailable: true,
      pronouns: "she/her",
      location: "San Francisco, CA",
      experience: [
        { title: "Senior Data Scientist", company: "Meta", startDate: "2021-03", endDate: "", description: "Leading ML model development for content recommendations", current: true },
        { title: "Data Scientist", company: "Amazon", startDate: "2019-07", endDate: "2021-02", description: "Built predictive models for supply chain optimization", current: false },
      ],
      socials: { linkedin: "linkedin.com/in/aisharobinson", github: "github.com/arobinson" },
    },
    {
      username: "mgarcia",
      password: hashedPassword,
      email: "marcus.garcia@university.edu",
      firstName: "Marcus",
      lastName: "Garcia",
      avatar: null,
      bio: "Civil engineering student with a focus on sustainable infrastructure. Looking for summer internship opportunities.",
      title: "Member",
      major: "Civil Engineering",
      graduationYear: 2026,
      role: "contributor",
      status: "student",
      organizationId: org.id,
      isMentorAvailable: false,
      pronouns: "he/him",
      location: "Austin, TX",
      experience: [],
      socials: { linkedin: "linkedin.com/in/marcusgarcia" },
    },
  ];

  const createdUsers = [];
  for (const u of users) {
    const user = await storage.createUser(u as any);
    createdUsers.push(user);
  }

  await storage.createUser({
    username: "admin",
    password: hashedPassword,
    email: "admin@legacyconnect.com",
    firstName: "Platform",
    lastName: "Admin",
    avatar: null,
    bio: "Super administrator of the Legacy Connect platform.",
    title: "Super Admin",
    major: null,
    graduationYear: null,
    role: "super_admin",
    status: "alumni",
    organizationId: org.id,
    isMentorAvailable: false,
    pronouns: null,
    location: null,
    experience: [],
    socials: {},
  } as any);

  const postContents = [
    { content: "Excited to announce our upcoming Engineering Career Fair! Over 30 companies will be present. Mark your calendars for next month. This is a great opportunity to network and find internship/full-time positions.", topic: "announcements", authorIndex: 0 },
    { content: "Just wrapped up an incredible workshop on Machine Learning fundamentals. Thank you to everyone who attended! Slides and resources are available in the shared drive.", topic: "main", authorIndex: 1 },
    { content: "Looking for study group partners for the FE Exam prep. Meeting every Wednesday at the engineering library, 6-8 PM. All majors welcome!", topic: "help-needed", authorIndex: 4 },
    { content: "Proud to share that our chapter raised $5,000 for STEM scholarships last semester! Your generosity makes a real difference in students' lives.", topic: "announcements", authorIndex: 2 },
    { content: "Just got my offer from Google! Huge thanks to the mentorship program - Aisha's advice on interview prep was invaluable. This community truly changes lives.", topic: "shout-out", authorIndex: 1 },
  ];

  for (const p of postContents) {
    await storage.createPost({
      authorId: createdUsers[p.authorIndex].id,
      organizationId: org.id,
      content: p.content,
      topic: p.topic,
    });
  }

  const eventData = [
    {
      title: "Annual Engineering Career Fair",
      description: "Connect with top engineering companies. Bring your resume and dress professionally. Over 30 companies including Tesla, Google, Boeing, and more.",
      date: "2026-03-15",
      time: "10:00 AM - 4:00 PM",
      location: "Engineering Building Atrium",
      hostId: createdUsers[0].id,
      organizationId: org.id,
      eventType: "everyone",
      isVirtual: false,
    },
    {
      title: "Alumni Networking Mixer",
      description: "An evening of networking with successful alumni from various industries. Light refreshments will be served.",
      date: "2026-03-22",
      time: "6:00 PM - 9:00 PM",
      location: "Grand Ballroom, Student Union",
      hostId: createdUsers[3].id,
      organizationId: org.id,
      eventType: "everyone",
      isVirtual: false,
    },
    {
      title: "Virtual Python Workshop",
      description: "Intermediate Python workshop focused on data science libraries: NumPy, Pandas, and Matplotlib.",
      date: "2026-04-05",
      time: "2:00 PM - 4:00 PM",
      location: "Online - Zoom",
      hostId: createdUsers[1].id,
      organizationId: org.id,
      eventType: "student-only",
      isVirtual: true,
      meetingLink: "https://zoom.us/j/example",
    },
  ];

  for (const e of eventData) {
    await storage.createEvent(e as any);
  }

  const donationData = [
    { donorId: createdUsers[0].id, organizationId: org.id, amount: 25000, isRecurring: true, message: "Monthly contribution to support scholarships" },
    { donorId: createdUsers[3].id, organizationId: org.id, amount: 50000, isRecurring: false, message: "For the STEM outreach program" },
    { donorId: createdUsers[3].id, organizationId: org.id, amount: 10000, isRecurring: true, message: "Monthly mentorship program support" },
  ];

  for (const d of donationData) {
    await storage.createDonation(d);
  }

  console.log("Database seeded successfully");
}
