import industryInstituteImage from '../assets/Industry-Institute-Interaction.jpeg'
import technologyTrainingImage from '../assets/slide1.png'
import facultyDevelopmentImage from '../assets/faculty-devlopment.jpg'
import industryInteractionImage from '../assets/slide2.jpg'
import studentCareerImage from '../assets/student.png'
import projectsInnovationImage from '../assets/entrepreneurship-development.jpeg'

export const serviceHref = (slug) => `/services/${slug}`

export const instituteCollaborationAbout = [
  'Institute Collaboration is a key initiative of ProAzure Academy, focused on building strong partnerships with educational institutions to bridge the gap between academic learning and industry requirements.',
  'Through structured collaborations with colleges, polytechnics, universities, and other educational organizations, ProAzure Academy aims to create opportunities for students and faculty members through industry-oriented training, technology development, innovation, research, and practical learning.',
  'Our collaboration model helps institutions enhance their academic ecosystem by integrating emerging technologies, industry expertise, and skill development initiatives into the learning environment.',
]

export const servicePages = [
  {
    slug: 'institute-collaboration',
    title: 'Institute Collaboration',
    description:
      'MoUs, academic partnerships, CoE planning, and customized institutional skill development initiatives.',
    details:
      'We partner with colleges and universities to design industry-ready programs, establish Centers of Excellence, and align academic outcomes with current technology needs.',
    highlights: [
      'MoUs and academic partnerships',
      'Center of Excellence planning',
      'Customized skill-development roadmaps',
      'Faculty and student enablement',
    ],
    image: industryInstituteImage,
  },
  {
    slug: 'technology-training',
    title: 'Technology Training',
    description:
      'Practical learning in AI, Data Science, Machine Learning, Robotics, and Intelligent Automation.',
    details:
      'Hands-on programs help students apply emerging technologies through practical labs, guided projects, and industry-oriented case studies.',
    highlights: [
      'AI and Data Science',
      'Machine Learning and Robotics',
      'Intelligent Automation',
      'Project-based assessments',
    ],
    image: technologyTrainingImage,
    intro: [
      'ProAzure Academy delivers practical, industry-oriented technology training designed to help students and professionals develop relevant technical knowledge through structured learning, hands-on exercises and project-based activities.',
      'Our training programmes cover emerging technologies and in-demand industry domains, including Artificial Intelligence, Machine Learning, Data Science, Robotics, Automation, Software Development and Digital Transformation. Each programme is designed with a structured curriculum that combines conceptual understanding with practical implementation, enabling learners to explore real-world applications of modern technologies.',
      'We emphasize experiential learning through practical assignments, guided projects, collaborative activities and technology-driven problem-solving. By encouraging learners to apply their knowledge in realistic scenarios, ProAzure Academy aims to strengthen technical capabilities, analytical thinking, creativity and professional confidence.',
    ],
    offer: {
      sections: [
        {
          heading: 'What We Offer',
          lead: 'Organize your training into technology domains:',
          domains: [
            { domain: 'Artificial Intelligence', topics: 'AI, Generative AI, Agentic AI' },
            { domain: 'Data Science', topics: 'Python, Data Analytics, Machine Learning' },
            { domain: 'Software Development', topics: 'Java, Python, Web Development' },
            { domain: 'Cloud Computing', topics: 'AWS, Azure, Cloud Fundamentals' },
            { domain: 'Robotics & Automation', topics: 'Robotics, IoT, Intelligent Automation' },
            { domain: 'Emerging Technologies', topics: 'Cybersecurity, Blockchain, Industry 4.0' },
          ],
        },
      ],
    },
  },
  {
    slug: 'faculty-development',
    title: 'Faculty Development',
    description:
      'Technical FDPs, train-the-trainer sessions, and emerging technology upskilling for educators.',
    details:
      'Our FDPs help educators stay current with emerging technologies and translate new knowledge into effective classroom practice.',
    highlights: [
      'Technical FDPs',
      'Train-the-trainer sessions',
      'Emerging technology upskilling',
      'Teaching resource support',
    ],
    image: facultyDevelopmentImage,
    intro: [
      'ProAzure Academy supports faculty members and educators through structured professional development initiatives focused on emerging technologies, modern teaching practices, research capabilities and industry-relevant knowledge.',
      'Our Faculty Development Programmes (FDPs) are designed to enhance teaching effectiveness, strengthen technical expertise and introduce educators to emerging fields such as Artificial Intelligence, Machine Learning, Data Science, Robotics, Automation and Digital Transformation. These programmes combine expert-led sessions, practical demonstrations, interactive workshops and technology-based learning activities.',
      'We encourage faculty members to integrate innovative teaching methodologies, digital tools and project-based learning approaches into their academic environments. Through hands-on activities, collaborative discussions and exposure to real-world technological applications, educators can strengthen their ability to deliver engaging, relevant and outcome-oriented learning experiences.',
    ],
    offer: {
      sections: [
        {
          heading: 'What We Offer',
          table: true,
          items: [
            {
              title: 'Faculty Development Programmes (FDPs)',
              description:
                'Structured programmes that strengthen subject expertise, teaching practice and professional growth for faculty across disciplines.',
            },
            {
              title: 'Emerging Technology Workshops',
              description:
                'Hands-on workshops introducing Artificial Intelligence, Data Science, Robotics, Cloud and other in-demand technologies.',
            },
            {
              title: 'Technical Skill Enhancement',
              description:
                'Focused sessions that build practical, up-to-date technical skills educators can apply directly in the classroom.',
            },
            {
              title: 'Research and Publication Guidance',
              description:
                'Support for identifying research topics, structuring papers and preparing work for quality publication.',
            },
            {
              title: 'Industry Exposure Programmes',
              description:
                'Opportunities to engage with current industry practices, tools and expectations so teaching stays relevant.',
            },
            {
              title: 'Modern Teaching Methodologies',
              description:
                'Approaches for outcome-based, learner-centred and technology-enabled classroom delivery.',
            },
            {
              title: 'Technical Training for Educators',
              description:
                'Applied training that helps educators confidently plan and teach modern technical subjects.',
            },
          ],
        },
      ],
    },
  },
  {
    slug: 'industry-interaction',
    title: 'Industry Interaction',
    description:
      'Expert talks, corporate visits, industry mentoring, project reviews, and innovation activities.',
    details:
      'We connect campus communities with industry experts so students and educators can explore real-world practices, tools, and career expectations.',
    highlights: [
      'Expert talks and webinars',
      'Corporate visits',
      'Industry mentoring',
      'Project reviews and innovation activities',
    ],
    hideFramework: true,
    offer: {
      sections: [
        {
          heading: 'What We Offer',
          table: true,
          items: [
            {
              title: 'Industry Expert Guest Lectures',
              description:
                'Lectures by experienced industry professionals on current tools, practices and career expectations.',
            },
            {
              title: 'Corporate Interaction Sessions',
              description:
                'Direct sessions with corporate teams to understand workplace roles, processes and expectations.',
            },
            {
              title: 'Industrial Visits',
              description:
                'Guided visits to industry facilities that show real production, engineering and technology environments.',
            },
            {
              title: 'Expert Webinars',
              description:
                'Online sessions with subject-matter experts on emerging technologies and industry trends.',
            },
            {
              title: 'Technical Seminars and Conferences',
              description:
                'Seminars and conferences that share technical knowledge, research and practical industry insights.',
            },
            {
              title: 'Industry Mentorship',
              description:
                'Mentoring from industry practitioners to guide projects, skills and career planning.',
            },
            {
              title: 'Corporate Knowledge-Sharing Sessions',
              description:
                'Sessions where industry teams share practical experiences, tools and lessons from real projects.',
            },
            {
              title: 'Industry-Academia Networking',
              description:
                'Networking opportunities that connect students, faculty and industry representatives.',
            },
          ],
        },
      ],
    },
    journey: {
      heading: 'How It Works',
      steps: [
        'Institution Request',
        'Industry Expert Identification',
        'Session Planning',
        'Interaction',
        'Feedback and Evaluation',
      ],
    },
    intro: [
      'ProAzure Academy facilitates meaningful interactions between educational institutions, students and industry professionals to bridge the gap between academic learning and real-world industry expectations.',
      'Through structured industry interaction initiatives, we create opportunities for students and educators to engage with professionals, understand current industry practices and gain insights into emerging technologies. These initiatives include expert talks, guest lectures, technical seminars, industry webinars, panel discussions, workshops and knowledge-sharing sessions.',
      "We encourage direct engagement between academic institutions and industry representatives to promote the exchange of technical knowledge, practical experiences and professional insights. Such interactions help students understand workplace expectations, explore different career paths and identify the technical and professional competencies required in today's evolving job market.",
    ],
    image: industryInteractionImage,
  },
  {
    slug: 'student-career-services',
    title: 'Student Career Services',
    description:
      'Communication, aptitude, resume preparation, interview readiness, and career guidance.',
    details:
      'Career-focused support builds confidence and employability through structured preparation, mock interviews, and personalized guidance.',
    highlights: [
      'Communication and aptitude training',
      'Resume preparation',
      'Interview readiness',
      'Career guidance',
    ],
    image: studentCareerImage,
    hideFramework: true,
    intro: [
      'ProAzure Academy focuses on improving student employability through career guidance, professional development, practical skill enhancement and exposure to industry expectations.',
      'Our career development initiatives are designed to help students identify their strengths, understand career opportunities and develop the competencies required to succeed in a competitive professional environment. We provide structured learning opportunities that focus on technical proficiency, communication skills, problem-solving abilities, teamwork and professional conduct.',
      'Through industry-oriented training, practical assignments, project-based learning and expert interactions, students gain opportunities to apply their knowledge to real-world challenges. We also emphasize emerging technology skills, digital competencies and hands-on experience to help learners understand the practical requirements of different professional roles.',
    ],
    offer: {
      sections: [
        {
          heading: 'What We Offer',
          table: true,
          items: [
            {
              title: 'Career Guidance and Counselling',
              description:
                'One-to-one guidance that helps students understand career options and make informed decisions.',
            },
            {
              title: 'Resume and Portfolio Development',
              description:
                'Support to build professional resumes and portfolios that present skills and projects effectively.',
            },
            {
              title: 'Interview Preparation',
              description:
                'Mock interviews, feedback and preparation strategies for technical and HR interview rounds.',
            },
            {
              title: 'Communication and Soft Skills',
              description:
                'Training in communication, presentation, teamwork and workplace professional conduct.',
            },
            {
              title: 'Aptitude and Technical Assessment',
              description:
                'Practice assessments for aptitude, reasoning and technical fundamentals used in hiring.',
            },
            {
              title: 'Internship Guidance',
              description:
                'Guidance on finding, applying for and making the most of internship opportunities.',
            },
            {
              title: 'Career Readiness Programmes',
              description:
                'Structured programmes that prepare students for the expectations of professional roles.',
            },
            {
              title: 'Professional Development Workshops',
              description:
                'Workshops that strengthen workplace skills, personal branding and career planning.',
            },
          ],
        },
      ],
    },
    placement: true,
    journey: {
      heading: 'Career Development Journey',
      steps: [
        'Career Assessment',
        'Skill Gap Identification',
        'Personalized Learning Guidance',
        'Resume and Portfolio Preparation',
        'Interview Readiness',
        'Career Opportunity Awareness',
      ],
    },
  },
  {
    slug: 'projects-and-innovation',
    title: 'Projects & Innovation',
    description:
      'Mini-projects, capstone guidance, prototypes, and practical problem-solving activities.',
    details:
      'Students work on practical problem statements, build prototypes, and receive guidance to turn ideas into demonstrable outcomes.',
    highlights: [
      'Mini-projects and capstones',
      'Prototype development',
      'Practical problem-solving',
      'Innovation showcases',
    ],
    image: projectsInnovationImage,
    hideFramework: true,
    intro: [
      'ProAzure Academy encourages students, faculty and innovators to transform their ideas into practical solutions through project-based learning, research guidance, technical mentorship and collaborative innovation initiatives.',
      'Our innovation-focused initiatives provide a supportive environment where learners can explore new concepts, experiment with emerging technologies and develop creative approaches to real-world challenges. We promote a culture of curiosity, critical thinking, experimentation and continuous improvement, enabling participants to move beyond theoretical knowledge and engage in meaningful technology-driven activities.',
      'Through guided projects, research-oriented learning, technical workshops and mentorship from experienced professionals, participants are encouraged to identify problems, explore possible solutions and develop functional prototypes or project outcomes. Our focus areas include Artificial Intelligence, Machine Learning, Data Science, Robotics, Intelligent Automation, Software Development and other emerging technology domains.',
    ],
    offer: {
      sections: [
        {
          heading: 'What We Offer',
          table: true,
          items: [
            {
              title: 'Industry-Oriented Projects',
              description:
                'Project work aligned with real industry problems, tools and delivery expectations.',
            },
            {
              title: 'Final-Year Academic Projects',
              description:
                'Guidance for final-year academic projects from problem selection to final demonstration.',
            },
            {
              title: 'Research and Development Support',
              description:
                'Support for research and development activities, experimentation and technical exploration.',
            },
            {
              title: 'Prototype Development',
              description:
                'Hands-on support to turn concepts into working prototypes and demonstrable solutions.',
            },
            {
              title: 'Innovation Challenges and Hackathons',
              description:
                'Challenge-based events where teams solve practical problems and present innovative ideas.',
            },
            {
              title: 'Technical Mentorship',
              description:
                'Mentoring from technical experts to guide project direction, implementation and review.',
            },
            {
              title: 'Entrepreneurship and Startup Guidance',
              description:
                'Guidance on validating ideas, building business models and taking solutions toward startup.',
            },
            {
              title: 'Research Paper Writing and Publication Guidance',
              description:
                'Support for structuring research, writing papers and preparing work for publication.',
            },
          ],
        },
      ],
    },
    achievements: true,
    journey: {
      heading: 'Innovation Process',
      steps: [
        'Idea Generation',
        'Problem Identification',
        'Research',
        'Design',
        'Development',
        'Testing',
        'Presentation',
      ],
    },
  },
].map((service) => ({ ...service, href: serviceHref(service.slug) }))

export const serviceLinks = servicePages
  .filter(({ slug }) => slug !== 'institute-collaboration')
  .map(({ title, href }) => ({ label: title, href }))

export function findServicePage(pathname) {
  const normalized = pathname.replace(/\/$/, '') || '/'
  if (normalized === '/services') return servicePages[0]
  if (normalized === '/services/institute-collaboration') return null
  return servicePages.find((service) => service.href === normalized) || null
}
