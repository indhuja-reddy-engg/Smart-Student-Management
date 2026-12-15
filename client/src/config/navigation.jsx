import {
  AttendanceIcon,
  BookIcon,
  ClipboardIcon,
  ClockIcon,
  DashboardIcon,
  ReportsIcon,
  ServerIcon,
  SparkIcon,
  StudentsIcon,
  TrendIcon,
  UserIcon,
  WarningIcon,
  CalendarIcon,
  CalendarDaysIcon,
  GraduationIcon,
  FileTextIcon,
} from '../components/icons';

/**
 * Sidebar links per role. Administrative work, teaching and student study
 * tools sit in separate groups, so the next step is always obvious.
 */
export const navGroupsFor = (role) => {
  if (role === 'student') {
    return [
      {
        label: null,
        items: [{ label: 'My portal', to: '/portal', icon: DashboardIcon, end: true }],
      },
      {
        label: 'Academic',
        items: [
          { label: 'My attendance', to: '/portal/attendance', icon: AttendanceIcon },
          { label: 'My timetable', to: '/portal/timetable', icon: CalendarDaysIcon },
          { label: 'My assignments', to: '/portal/assignments', icon: ClipboardIcon },
          { label: 'Academic history', to: '/portal/academic-history', icon: GraduationIcon },
        ],
      },
      {
        label: 'Student services',
        items: [
          { label: 'Leave application', to: '/portal/leave', icon: FileTextIcon },
        ],
      },
      {
        label: 'Study support',
        items: [
          { label: 'AI assistant', to: '/portal/assistant', icon: SparkIcon },
          { label: 'Study planner', to: '/portal/planner', icon: CalendarIcon },
        ],
      },
    ];
  }

  if (role === 'faculty') {
    return [
      {
        label: null,
        items: [{ label: 'Dashboard', to: '/', icon: DashboardIcon, end: true }],
      },
      {
        label: 'My teaching',
        items: [
          { label: 'My students', to: '/students', icon: StudentsIcon },
          { label: 'Courses', to: '/courses', icon: BookIcon },
          { label: 'My syllabus', to: '/my-syllabus', icon: BookIcon },
          { label: "Today's teaching plan", to: '/teaching-plan', icon: CalendarIcon },
          { label: 'My timetable', to: '/faculty/timetable', icon: CalendarDaysIcon },
          { label: 'Attendance', to: '/attendance', icon: AttendanceIcon },
          { label: 'Assignments', to: '/assignments', icon: ClipboardIcon },
          { label: 'Risk centre', to: '/risk', icon: WarningIcon },
        ],
      },
      {
        label: 'Administration',
        items: [{ label: 'Reports', to: '/reports', icon: ReportsIcon }],
      },
    ];
  }

  return [
    {
      label: null,
      items: [{ label: 'Dashboard', to: '/', icon: DashboardIcon, end: true }],
    },
    {
      label: 'Academic',
      items: [
        { label: 'Students', to: '/students', icon: StudentsIcon },
        { label: 'Courses', to: '/courses', icon: BookIcon },
        { label: 'Attendance', to: '/attendance', icon: AttendanceIcon },
        { label: 'Performance', to: '/performance', icon: TrendIcon },
        { label: 'Risk centre', to: '/risk', icon: WarningIcon },
      ],
    },
    {
      label: 'Teaching',
      items: [
        { label: 'Faculty', to: '/faculty', icon: UserIcon },
        { label: 'Assignments', to: '/assignments', icon: ClipboardIcon },
        { label: 'Syllabus management', to: '/syllabus', icon: BookIcon },
        { label: 'Teaching progress overview', to: '/teaching-progress', icon: TrendIcon },
      ],
    },
    {
      label: 'Administration',
      items: [
        { label: 'Reports', to: '/reports', icon: ReportsIcon },
        { label: 'Activity log', to: '/activity', icon: ClockIcon },
        { label: 'System status', to: '/status', icon: ServerIcon },
      ],
    },
  ];
};

export const pageTitles = {
  '/': 'Dashboard',
  '/students': 'Students',
  '/courses': 'Courses',
  '/attendance': 'Attendance',
  '/performance': 'Performance',
  '/risk': 'Risk centre',
  '/faculty': 'Faculty',
  '/assignments': 'Assignments',
  '/syllabus': 'Syllabus management',
  '/teaching-progress': 'Teaching progress overview',
  '/my-syllabus': 'My syllabus',
  '/teaching-plan': "Today's teaching plan",
  '/reports': 'Reports',
  '/activity': 'Activity log',
  '/status': 'System status',
  '/portal': 'My portal',
  '/portal/attendance': 'My attendance',
  '/portal/timetable': 'My timetable',
  '/faculty/timetable': 'My timetable',
  '/portal/assignments': 'My assignments',
  '/portal/academic-history': 'Academic history',
  '/portal/leave': 'Leave application',
  '/portal/assistant': 'AI assistant',
  '/portal/planner': 'Study planner',
  '/faculty/mentees': 'My Mentees',
'/mentorship/requests': 'Meeting Requests',
'/portal/mentor': 'My Mentor',
};
