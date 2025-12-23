
export interface CustomFieldDefinition {
  id: string;
  label: string;
}

export interface Holiday {
  id: string;
  date: string;
  name: string;
}

export interface Student {
  id: string;
  name: string;
  rollNo: string;
  className: string;
  dob: string;
  placeOfBirth?: string;
  address: string;
  phone: string;
  alternatePhone?: string;
  customFields?: Record<string, string>;
}

export interface AttendanceRecord {
  id: string;
  date: string;
  studentId: string;
  present: boolean;
}

export interface Subject {
  id: string;
  name: string;
  maxMarks: number;
  isCustom?: boolean; // Flag to identify user-added subjects
  evaluationType?: 'marks' | 'grade'; // Defines if the subject is evaluated by marks or grades
}

export interface Exam {
  id: string;
  title: string;
  type: '1st Unit Test' | '1st Semester' | '2nd Unit Test' | '2nd Semester' | 'Annual' | 'Class Test' | 'Other';
  date: string;
  className: string;
  customMaxMarks?: { [subjectId: string]: number }; // Store max marks per exam
  activeSubjectIds?: string[]; // Only these subjects are part of this exam (useful for Class Tests)
  customSubjects?: Subject[]; // Subjects specific to this exam (e.g. Art, PE)
}

export interface StudentResult {
  id: string;
  studentId: string;
  examId: string; // Link to specific exam
  marks: { [subjectId: string]: number | string };
  aiRemark?: string;
}

export interface AnnualRecord {
  studentId: string;
  academicYear: string;
  grades: { [subjectName: string]: string }; // Storing by name as subjects might be custom/dynamic
  remarks: string;
  hobbies: string;
  improvements: string;
  customSubjects: string[]; // List of custom subject names added for this specific student
  subjectOrder?: string[]; // Order of subjects for report card
  medium?: 'English' | 'Semi'; // Medium of instruction preference for the certificate
}

export type TabView = 'students' | 'attendance' | 'results' | 'annual';

export interface ClassOption {
  value: string;
  label: string;
}

export const CLASSES: ClassOption[] = [
  { value: 'Nursery', label: 'Nursery' },
  { value: 'Jr. KG', label: 'Jr. KG' },
  { value: 'Sr. KG', label: 'Sr. KG' },
  { value: 'Class 1', label: 'Class 1' },
  { value: 'Class 2', label: 'Class 2' },
  { value: 'Class 3', label: 'Class 3' },
  { value: 'Class 4', label: 'Class 4' },
  { value: 'Class 5', label: 'Class 5' },
  { value: 'Class 6', label: 'Class 6' },
  { value: 'Class 7', label: 'Class 7' },
  { value: 'Class 8', label: 'Class 8' },
  { value: 'Class 9', label: 'Class 9' },
  { value: 'Class 10', label: 'Class 10' },
];

export const getSubjectsForClass = (className: string): Subject[] => {
  // Pre-primary
  if (['Nursery', 'Jr. KG', 'Sr. KG'].includes(className)) {
     return [
       { id: 'eng', name: 'English', maxMarks: 50 },
       { id: 'math', name: 'Maths', maxMarks: 50 },
       { id: 'art', name: 'Art/Craft', maxMarks: 50 },
       { id: 'gk', name: 'G.K.', maxMarks: 50 },
     ];
  }
  
  if (className.startsWith('Class ')) {
    const num = parseInt(className.replace('Class ', ''));
    
    // 1st to 4th: Marathi, Maths, EVS, English
    if (num >= 1 && num <= 4) {
      return [
        { id: 'mar', name: 'Marathi', maxMarks: 50 },
        { id: 'math', name: 'Maths', maxMarks: 50 },
        { id: 'evs', name: 'EVS', maxMarks: 50 },
        { id: 'eng', name: 'English', maxMarks: 50 },
      ];
    }
    
    // 5th to 8th: History, Geo, Maths, Sci, Marathi, Hindi, English
    if (num >= 5 && num <= 8) {
      return [
        { id: 'eng', name: 'English', maxMarks: 100 },
        { id: 'mar', name: 'Marathi', maxMarks: 100 },
        { id: 'hin', name: 'Hindi', maxMarks: 100 },
        { id: 'math', name: 'Maths', maxMarks: 100 },
        { id: 'sci', name: 'Science', maxMarks: 100 },
        { id: 'hist', name: 'History', maxMarks: 50 },
        { id: 'geo', name: 'Geography', maxMarks: 50 },
      ];
    }

    // 9th and 10th: Split Maths/Sci, Hist/Geo
    if (num >= 9 && num <= 10) {
      return [
        { id: 'eng', name: 'English', maxMarks: 100 },
        { id: 'mar', name: 'Marathi', maxMarks: 100 },
        { id: 'hin', name: 'Hindi', maxMarks: 100 },
        { id: 'math1', name: 'Maths I', maxMarks: 40 },
        { id: 'math2', name: 'Maths II', maxMarks: 40 },
        { id: 'sci1', name: 'Science I', maxMarks: 40 },
        { id: 'sci2', name: 'Science II', maxMarks: 40 },
        { id: 'hist', name: 'History', maxMarks: 40 },
        { id: 'geo', name: 'Geography', maxMarks: 40 },
      ];
    }
  }
  
  // Fallback
  return [
    { id: 'eng', name: 'English', maxMarks: 100 },
    { id: 'math', name: 'Maths', maxMarks: 100 },
  ];
};