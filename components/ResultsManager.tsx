import React, { useState, useEffect, useMemo } from 'react';
import { Student, StudentResult, AttendanceRecord, CLASSES, getSubjectsForClass, Exam, Subject } from '../types';
import { Wand2, Printer, Plus, ChevronDown, FileText, Trash2, List, X, Eye, Save, CheckCircle2, BookPlus, FileDown } from 'lucide-react';
import { generateStudentRemark } from '../services/geminiService';

interface ResultsManagerProps {
  students: Student[];
  results: StudentResult[];
  setResults: React.Dispatch<React.SetStateAction<StudentResult[]>>;
  attendance: AttendanceRecord[];
  selectedClass: string;
  setSelectedClass: (cls: string) => void;
  exams: Exam[];
  setExams: React.Dispatch<React.SetStateAction<Exam[]>>;
}

// Helper to get consolidated headers for PDF
interface ConsolidatedSubject {
  name: string;
  maxMarks: number;
  evaluationType?: 'marks' | 'grade';
  sourceIds: string[];
}

const getConsolidatedHeader = (subjects: Subject[]): ConsolidatedSubject[] => {
   const hasMath1 = subjects.some(s => s.id === 'math1');
   // If no split subjects detected, return original list mapping
   if (!hasMath1) {
     return subjects.map(s => ({
       name: s.name,
       maxMarks: s.maxMarks,
       evaluationType: s.evaluationType,
       sourceIds: [s.id]
     }));
   }

   const list: ConsolidatedSubject[] = [];
   const processed = new Set<string>();
   
   // Helper to add subject if exists
   const findAndAdd = (id: string, overrideName?: string) => {
     const s = subjects.find(sub => sub.id === id);
     if (s && !processed.has(id)) {
       list.push({ 
           name: overrideName || s.name, 
           maxMarks: s.maxMarks, 
           evaluationType: s.evaluationType, 
           sourceIds: [s.id] 
       });
       processed.add(id);
     }
   };
   
   findAndAdd('eng');
   findAndAdd('mar');
   findAndAdd('hin');
   
   // Consolidated Mathematics
   const m1 = subjects.find(s => s.id === 'math1');
   const m2 = subjects.find(s => s.id === 'math2');
   if (m1 && m2) {
     list.push({
       name: 'Mathematics',
       maxMarks: m1.maxMarks + m2.maxMarks,
       evaluationType: 'marks',
       sourceIds: ['math1', 'math2']
     });
     processed.add('math1'); processed.add('math2');
   } else {
     findAndAdd('math1'); findAndAdd('math2');
   }

   // Consolidated Science
   const s1 = subjects.find(s => s.id === 'sci1');
   const s2 = subjects.find(s => s.id === 'sci2');
   if (s1 && s2) {
     list.push({
       name: 'Science & Technology',
       maxMarks: s1.maxMarks + s2.maxMarks,
       evaluationType: 'marks',
       sourceIds: ['sci1', 'sci2']
     });
     processed.add('sci1'); processed.add('sci2');
   } else {
     findAndAdd('sci1'); findAndAdd('sci2');
   }

    // Consolidated Social Science
   const h = subjects.find(s => s.id === 'hist');
   const g = subjects.find(s => s.id === 'geo');
   if (h && g) {
     list.push({
       name: 'Social Sciences',
       maxMarks: h.maxMarks + g.maxMarks,
       evaluationType: 'marks',
       sourceIds: ['hist', 'geo']
     });
     processed.add('hist'); processed.add('geo');
   } else {
     findAndAdd('hist'); findAndAdd('geo');
   }

   // Remaining Subjects (Custom)
   subjects.forEach(s => {
     if (!processed.has(s.id)) {
       list.push({ name: s.name, maxMarks: s.maxMarks, evaluationType: s.evaluationType, sourceIds: [s.id] });
       processed.add(s.id);
     }
   });
   
   return list;
};

const ResultsManager: React.FC<ResultsManagerProps> = ({
  students,
  results,
  setResults,
  attendance,
  selectedClass,
  setSelectedClass,
  exams,
  setExams
}) => {
  const [loadingAi, setLoadingAi] = useState<string | null>(null);
  const [selectedExamId, setSelectedExamId] = useState<string>('');
  
  // Create Exam Modal
  const [isExamModalOpen, setIsExamModalOpen] = useState(false);
  // Manage Exams Modal
  const [isManageExamsOpen, setIsManageExamsOpen] = useState(false);
  // Preview Modal
  const [isPreviewOpen, setIsPreviewOpen] = useState(false);
  const [previewContent, setPreviewContent] = useState('');
  // Save Success State
  const [showSaveSuccess, setShowSaveSuccess] = useState(false);

  // Add Subject Modal
  const [isAddSubjectModalOpen, setIsAddSubjectModalOpen] = useState(false);
  const [customSubjectName, setCustomSubjectName] = useState('');
  const [customSubjectMaxMarks, setCustomSubjectMaxMarks] = useState('50');
  const [customSubjectType, setCustomSubjectType] = useState<'marks' | 'grade'>('marks');

  const [newExamTitle, setNewExamTitle] = useState('');
  const [newExamType, setNewExamType] = useState<Exam['type']>('1st Unit Test');
  const [newExamDate, setNewExamDate] = useState('');
  const [selectedSubjectIds, setSelectedSubjectIds] = useState<string[]>([]);

  // Get exams for the selected class
  const classExams = useMemo(() => exams.filter(e => e.className === selectedClass), [exams, selectedClass]);

  // Set default exam when class changes
  useEffect(() => {
    if (classExams.length > 0) {
      // If currently selected exam is not in this class, switch to first available
      if (!classExams.find(e => e.id === selectedExamId)) {
        setSelectedExamId(classExams[0].id);
      }
    } else {
      setSelectedExamId('');
    }
  }, [selectedClass, classExams, selectedExamId]);

  // Current Exam Object
  const currentExam = useMemo(() => exams.find(e => e.id === selectedExamId), [exams, selectedExamId]);

  // Compute active subjects based on class and Current Exam overrides
  const activeSubjects = useMemo(() => {
    const defaults = getSubjectsForClass(selectedClass);
    if (!currentExam) return defaults;
    
    // 1. Filter Standard Subjects by activeSubjectIds if they exist (for Class Tests or when explicitly hidden)
    let relevantSubjects = currentExam.activeSubjectIds 
      ? defaults.filter(s => currentExam.activeSubjectIds!.includes(s.id))
      : defaults;

    // 2. Add Custom Subjects specific to this exam
    if (currentExam.customSubjects) {
        relevantSubjects = [...relevantSubjects, ...currentExam.customSubjects];
    }

    // 3. Apply Max Marks Overrides
    const overrides = currentExam.customMaxMarks || {};
    
    return relevantSubjects.map(sub => ({
      ...sub,
      maxMarks: overrides[sub.id] !== undefined ? overrides[sub.id] : sub.maxMarks
    }));
  }, [selectedClass, currentExam]);

  const filteredStudents = students.filter(s => s.className === selectedClass);

  const getStudentResult = (id: string) => {
    const fallback = { studentId: id, marks: {}, aiRemark: undefined };
    if (!selectedExamId) return fallback;
    return results.find(r => r.studentId === id && r.examId === selectedExamId) || fallback;
  };

  const handleMarkChange = (studentId: string, subjectId: string, value: string) => {
    if (!selectedExamId) return;

    const currentSubject = activeSubjects.find(s => s.id === subjectId);
    
    let finalValue: string | number = value;

    if (currentSubject?.evaluationType === 'grade') {
        // Grade logic: Allow text, just uppercase it
        finalValue = value.toUpperCase();
    } else {
        // Marks logic
        const max = currentSubject ? currentSubject.maxMarks : 100;
        
        // Check for special codes (case insensitive)
        const upperVal = value.toUpperCase();
        
        if (upperVal === 'AB' || upperVal === 'NA') {
            finalValue = upperVal;
        } else {
            // Validation for numbers
            if (value === '') {
                 finalValue = '';
            } else {
                // Check if user is typing "A" or "N" to eventually type "AB" or "NA"
                if (/^(A|N)$/i.test(value)) {
                   finalValue = value.toUpperCase();
                } else if (/^(A|N)[B|A]$/i.test(value)) { 
                   // matches AB or NA entered casually
                   finalValue = value.toUpperCase();
                } else {
                   const num = Number(value);
                   if (isNaN(num)) return; // Ignore invalid text
                   finalValue = Math.min(Math.max(0, num), max);
                }
            }
        }
    }
    
    setResults(prev => {
      const existing = prev.find(r => r.studentId === studentId && r.examId === selectedExamId);
      if (existing) {
        return prev.map(r => (r.studentId === studentId && r.examId === selectedExamId) 
          ? { ...r, marks: { ...r.marks, [subjectId]: finalValue } } 
          : r
        );
      }
      return [...prev, { 
        id: crypto.randomUUID(),
        studentId, 
        examId: selectedExamId, 
        marks: { [subjectId]: finalValue } 
      }];
    });
  };

  const handleMaxMarkChange = (subjectId: string, newVal: string) => {
    if (!currentExam) return;
    const val = parseInt(newVal);
    if (isNaN(val) || val < 1) return;
    
    setExams(prev => prev.map(e => e.id === currentExam.id ? {
      ...e,
      customMaxMarks: {
        ...(e.customMaxMarks || {}),
        [subjectId]: val
      }
    } : e));
  };

  const handleAddCustomSubject = () => {
    if (!customSubjectName || !currentExam) return;
    const newSub: Subject = {
        id: `custom-${Date.now()}`,
        name: customSubjectName,
        maxMarks: customSubjectType === 'marks' ? (parseInt(customSubjectMaxMarks) || 50) : 0,
        isCustom: true,
        evaluationType: customSubjectType
    };
    
    setExams(prev => prev.map(e => e.id === currentExam.id ? {
        ...e,
        customSubjects: [...(e.customSubjects || []), newSub]
    } : e));
    
    setIsAddSubjectModalOpen(false);
    setCustomSubjectName('');
    setCustomSubjectMaxMarks('50');
    setCustomSubjectType('marks');
  };

  const handleDeleteSubject = (subject: Subject) => {
      if (!currentExam) return;
      if (!window.confirm(`Remove ${subject.name} from this exam?`)) return;

      if (subject.isCustom) {
          // It's a custom subject, remove from customSubjects array
          setExams(prev => prev.map(e => e.id === currentExam.id ? {
              ...e,
              customSubjects: (e.customSubjects || []).filter(s => s.id !== subject.id)
          } : e));
      } else {
          // It's a standard subject, update activeSubjectIds
          // If activeSubjectIds is undefined, it means all defaults are active. 
          // We need to calculate the new list = (allDefaults - thisSubject)
          
          const defaults = getSubjectsForClass(selectedClass);
          let currentActiveIds = currentExam.activeSubjectIds;
          
          if (!currentActiveIds) {
              currentActiveIds = defaults.map(s => s.id);
          }
          
          const newActiveIds = currentActiveIds.filter(id => id !== subject.id);
          
          setExams(prev => prev.map(e => e.id === currentExam.id ? {
              ...e,
              activeSubjectIds: newActiveIds
          } : e));
      }
  };

  const handleOpenCreateModal = () => {
    setNewExamTitle('');
    setNewExamType('1st Unit Test');
    setNewExamDate(new Date().toISOString().split('T')[0]);
    // Start with empty selection for Class Tests
    setSelectedSubjectIds([]);
    setIsExamModalOpen(true);
  }

  const handleCreateExam = () => {
    if (!newExamTitle) return;
    
    const newExam: Exam = {
      id: crypto.randomUUID(),
      title: newExamTitle,
      type: newExamType,
      date: newExamDate || new Date().toISOString().split('T')[0],
      className: selectedClass,
      customMaxMarks: {}, // Start with defaults
      // For Class Test, save selected subjects. For others, undefined (implies all)
      activeSubjectIds: newExamType === 'Class Test' ? selectedSubjectIds : undefined
    };
    setExams(prev => [...prev, newExam]);
    setSelectedExamId(newExam.id);
    setIsExamModalOpen(false);
  };

  const handleDeleteExam = (examId: string) => {
    if (window.confirm('Are you sure you want to delete this exam? All student marks associated with this exam will be lost.')) {
      setExams(prev => prev.filter(e => e.id !== examId));
      setResults(prev => prev.filter(r => r.examId !== examId));
      if (selectedExamId === examId) {
        setSelectedExamId('');
      }
    }
  };

  const handleSaveMarks = () => {
    // Simulate save action (data is auto-saved to state, which syncs to local storage)
    setShowSaveSuccess(true);
    setTimeout(() => setShowSaveSuccess(false), 3000);
  };

  const calculateTotalObtained = (studentId: string) => {
    const res = getStudentResult(studentId);
    return activeSubjects.reduce((sum, sub) => {
      // Don't add grade-based subjects to total marks
      if (sub.evaluationType === 'grade') return sum;

      const mark = res.marks?.[sub.id];
      if (typeof mark === 'number') {
        return sum + mark;
      }
      return sum;
    }, 0);
  };

  const calculateTotalMax = () => {
    return activeSubjects.reduce((sum, sub) => {
        // Don't add grade-based subjects to total max
        if (sub.evaluationType === 'grade') return sum;
        return sum + sub.maxMarks;
    }, 0);
  };

  const calculatePercentage = (studentId: string) => {
    const total = calculateTotalObtained(studentId);
    const maxTotal = calculateTotalMax();
    if (maxTotal === 0) return "0.0";
    return ((total / maxTotal) * 100).toFixed(1);
  };
  
  const getAttendancePercentage = (studentId: string) => {
     const studentRecords = attendance.filter(r => r.studentId === studentId);
     if (studentRecords.length === 0) return 0;
     const present = studentRecords.filter(r => r.present).length;
     return (present / studentRecords.length) * 100;
  };

  const handleGenerateRemark = async (student: Student) => {
    if (!selectedExamId) return;
    setLoadingAi(student.id);
    const result = getStudentResult(student.id);
    const attPct = getAttendancePercentage(student.id);
    
    const remark = await generateStudentRemark(student, result as StudentResult, activeSubjects, attPct);
    
    setResults(prev => {
      const existing = prev.find(r => r.studentId === student.id && r.examId === selectedExamId);
      if (existing) {
        return prev.map(r => (r.studentId === student.id && r.examId === selectedExamId) ? { ...r, aiRemark: remark } : r);
      }
      return [...prev, { 
        id: crypto.randomUUID(),
        studentId: student.id, 
        examId: selectedExamId, 
        marks: {}, 
        aiRemark: remark 
      }];
    });
    setLoadingAi(null);
  };

  // Export to Excel (CSV)
  const handleExportToExcel = () => {
    if (!currentExam) return;

    const consolidatedSubjects = getConsolidatedHeader(activeSubjects);
    const totalMax = calculateTotalMax();

    // Headers
    const headers = [
      'Sr No',
      'Roll No',
      'Student Name',
      ...consolidatedSubjects.map(s => `${s.name} (Max: ${s.evaluationType === 'grade' ? 'Grade' : s.maxMarks})`),
      `Total (Max: ${totalMax})`,
      'Percentage'
    ];

    // Rows
    const rows = filteredStudents.map((student, index) => {
       const result = getStudentResult(student.id);
       const marks = consolidatedSubjects.map(sub => {
          if (sub.evaluationType === 'grade') {
              return result.marks?.[sub.sourceIds[0]] || '-';
          } else {
             let total = 0;
             let hasVal = false;
             sub.sourceIds.forEach(id => {
                 const v = result.marks?.[id];
                 if (v !== undefined && v !== '' && !isNaN(Number(v))) {
                     total += Number(v);
                     hasVal = true;
                 }
             });
             return hasVal ? total : 0;
          }
       });

       const totalObtained = calculateTotalObtained(student.id);
       const percentage = calculatePercentage(student.id);

       return [
         index + 1,
         `"${student.rollNo}"`,
         `"${student.name}"`,
         ...marks,
         totalObtained,
         `${percentage}%`
       ];
    });

    const csvContent = [
      headers.join(','),
      ...rows.map(r => r.join(','))
    ].join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = `${currentExam.title}_${selectedClass}.csv`;
    link.click();
  };

  // Report Card Printing Logic
  const printReportCard = (student: Student) => {
    const printArea = document.getElementById('print-area');
    if (printArea && currentExam) {
      const result = getStudentResult(student.id);
      const percentage = calculatePercentage(student.id);
      const attendancePct = getAttendancePercentage(student.id).toFixed(1);
      const totalObtained = calculateTotalObtained(student.id);
      const totalMax = calculateTotalMax();
      
      const consolidatedSubjects = getConsolidatedHeader(activeSubjects);

      const content = `
        <style>
          @page { size: A4 portrait; margin: 0; }
          body { -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; margin: 0; padding: 0; }
          .report-container {
             width: 210mm;
             min-height: 296mm;
             padding: 10mm;
             box-sizing: border-box;
             position: relative;
             background: white;
          }
          .border-frame {
             border: 4px double #1e293b;
             height: 100%;
             min-height: 275mm;
             display: flex;
             flex-direction: column;
             padding: 8mm;
             position: relative;
          }
        </style>
        <div class="report-container">
          <div class="border-frame">
             <!-- Header -->
             <div class="text-center mb-8 relative z-10">
                <div class="inline-block px-4 mb-2">
                   <h4 class="text-xs font-bold text-slate-500 uppercase tracking-[0.2em]">Shree Ganesh Education Academy's</h4>
                </div>
                
                <h1 class="text-2xl font-black text-slate-900 uppercase leading-tight tracking-tight mb-1" style="font-family: serif;">
                   Indrayani International School
                </h1>
                <h1 class="text-2xl font-black text-slate-900 uppercase leading-tight tracking-tight" style="font-family: serif;">
                   Indrayani English Medium School
                </h1>
                
                <div class="mt-3 text-[10px] text-slate-600 max-w-lg mx-auto leading-relaxed font-medium">
                   Sector 18, Plot No. 23-26, Near Shivajirao Patil Garden, Koparkhairane, Navi Mumbai 400709 <br/>
                   Phone: 8425919111 / 8422019111
                </div>
                
                <div class="mt-6 flex items-center justify-center">
                    <div class="px-8 py-1.5 bg-slate-900 text-white rounded-full shadow-sm">
                       <h3 class="text-lg font-bold uppercase tracking-widest">${currentExam.title}</h3>
                    </div>
                </div>
                <p class="text-xs font-semibold text-slate-500 uppercase mt-2">Academic Year 2023-2024</p>
             </div>
             
             <!-- Student Details -->
             <div class="relative z-10 bg-slate-50 p-4 rounded-lg border border-slate-200 mb-8">
               <div class="grid grid-cols-2 gap-x-8 gap-y-3 text-sm">
                 <div class="flex items-baseline"><strong class="w-32 text-slate-700">Student Name:</strong> <span class="uppercase font-semibold text-slate-900 border-b border-dotted border-slate-400 flex-1">${student.name}</span></div>
                 <div class="flex items-baseline"><strong class="w-32 text-slate-700">Roll Number:</strong> <span class="uppercase font-semibold text-slate-900 border-b border-dotted border-slate-400 flex-1">${student.rollNo}</span></div>
                 <div class="flex items-baseline"><strong class="w-32 text-slate-700">Class:</strong> <span class="uppercase font-semibold text-slate-900 border-b border-dotted border-slate-400 flex-1">${student.className}</span></div>
                 <div class="flex items-baseline"><strong class="w-32 text-slate-700">Exam Type:</strong> <span class="uppercase font-semibold text-slate-900 border-b border-dotted border-slate-400 flex-1">${currentExam.type}</span></div>
                 <div class="flex items-baseline"><strong class="w-32 text-slate-700">D.O.B:</strong> <span class="uppercase font-semibold text-slate-900 border-b border-dotted border-slate-400 flex-1">${student.dob || 'N/A'}</span></div>
                 <div class="flex items-baseline"><strong class="w-32 text-slate-700">Place of Birth:</strong> <span class="uppercase font-semibold text-slate-900 border-b border-dotted border-slate-400 flex-1">${student.placeOfBirth || 'N/A'}</span></div>
               </div>
             </div>
             
             <!-- Marks Table -->
             <div class="flex-1">
                 <table class="w-full mb-8 border-collapse border border-slate-900 text-sm relative z-10">
                   <thead>
                     <tr class="bg-slate-200 text-slate-900">
                       <th class="border border-slate-900 p-2 text-left w-1/3 font-bold uppercase">Subject</th>
                       <th class="border border-slate-900 p-2 text-center w-1/3 font-bold uppercase">Max Marks</th>
                       <th class="border border-slate-900 p-2 text-center w-1/3 font-bold uppercase">Obtained</th>
                     </tr>
                   </thead>
                   <tbody>
                     ${consolidatedSubjects.map((sub, idx) => {
                       let displayVal: string | number = 0;
                       if (sub.evaluationType === 'grade') {
                           const val = result.marks?.[sub.sourceIds[0]];
                           displayVal = (val === undefined || val === '') ? '-' : val;
                       } else {
                          let total = 0;
                          let hasVal = false;
                          sub.sourceIds.forEach(id => {
                              const v = result.marks?.[id];
                              if (v !== undefined && v !== '' && !isNaN(Number(v))) {
                                  total += Number(v);
                                  hasVal = true;
                              }
                          });
                          displayVal = hasVal ? total : 0;
                       }
                       const maxMarksDisplay = sub.evaluationType === 'grade' ? 'Grade' : sub.maxMarks;
                       
                       return `
                       <tr class="${idx % 2 === 0 ? 'bg-white' : 'bg-slate-50'}">
                         <td class="border border-slate-900 p-2 font-semibold text-slate-800">${sub.name}</td>
                         <td class="border border-slate-900 p-2 text-center text-slate-600">${maxMarksDisplay}</td>
                         <td class="border border-slate-900 p-2 text-center font-bold text-slate-900">${displayVal}</td>
                       </tr>
                     `}).join('')}
                     <tr class="bg-slate-100 font-bold border-t-2 border-slate-900">
                       <td class="border border-slate-900 p-2 text-right text-slate-900">GRAND TOTAL</td>
                       <td class="border border-slate-900 p-2 text-center text-slate-900">${totalMax}</td>
                       <td class="border border-slate-900 p-2 text-center text-slate-900 text-lg">${totalObtained}</td>
                     </tr>
                     <tr class="font-bold">
                       <td class="border border-slate-900 p-2 text-right text-slate-900" colspan="2">PERCENTAGE</td>
                       <td class="border border-slate-900 p-2 text-center text-xl text-slate-900">${percentage}%</td>
                     </tr>
                     <tr class="font-bold">
                       <td class="border border-slate-900 p-2 text-right text-slate-700" colspan="2">ATTENDANCE</td>
                       <td class="border border-slate-900 p-2 text-center text-slate-700">${attendancePct}%</td>
                     </tr>
                   </tbody>
                 </table>
                 
                 <!-- Remarks -->
                 <div class="mb-8 relative z-10">
                   <h3 class="font-bold text-slate-900 mb-2 text-xs uppercase tracking-wide">Teacher's Remarks</h3>
                   <div class="italic text-slate-800 p-4 border border-slate-300 bg-slate-50 rounded-lg min-h-[60px] text-sm relative">
                     <span class="absolute top-2 left-2 text-4xl text-slate-300 font-serif leading-none">“</span>
                     <p class="relative z-10 px-4">${result.aiRemark || 'No remarks generated.'}</p>
                     <span class="absolute bottom-[-10px] right-2 text-4xl text-slate-300 font-serif leading-none">”</span>
                   </div>
                 </div>
             </div>
             
             <!-- Footer Signatures -->
             <div class="flex justify-between items-end mt-auto pt-4 px-8 relative z-10">
                <div class="text-center">
                  <div class="w-40 border-b-2 border-slate-800 mb-2"></div>
                  <span class="text-xs font-bold uppercase text-slate-600">Class Teacher</span>
                </div>
                
                <div class="h-16 w-16 opacity-10">
                    <!-- Seal Placeholder if needed -->
                </div>

                <div class="text-center">
                  <div class="w-40 border-b-2 border-slate-800 mb-2"></div>
                  <span class="text-xs font-bold uppercase text-slate-600">Principal</span>
                </div>
             </div>
             
             <div class="text-center mt-4">
                 <span class="text-[9px] text-slate-400 uppercase tracking-widest">Generated by Indrayani School System</span>
             </div>
          </div>
        </div>
      `;
      
      printArea.innerHTML = content;
      window.print();
    }
  };

  const generateClassSheetHtml = () => {
    if (!currentExam) return '';

    // Sort students by Total Marks Descending
    const sortedStudents = [...filteredStudents].sort((a, b) => {
      const totalA = calculateTotalObtained(a.id);
      const totalB = calculateTotalObtained(b.id);
      return totalB - totalA;
    });

    const totalMax = calculateTotalMax();
    const consolidatedSubjects = getConsolidatedHeader(activeSubjects);

    return `
      <style>
        @page { size: A4 landscape; margin: 10mm; }
        body { -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
      </style>
      <div class="p-4 font-sans bg-white text-black w-full relative">
        
        <div class="text-center mb-6 relative z-10 pt-2">
           <h4 class="text-xs font-bold text-slate-500 uppercase tracking-widest mb-1">Shree Ganesh Education Academy's</h4>
           <h1 class="text-2xl font-black text-slate-900 uppercase leading-tight font-serif">Indrayani International School</h1>
           <h1 class="text-2xl font-black text-slate-900 uppercase leading-tight font-serif">Indrayani English Medium School</h1>
           
           <div class="mt-4 flex items-center justify-center gap-4">
              <span class="px-4 py-1 bg-slate-900 text-white text-sm font-bold uppercase rounded-full">${currentExam.title}</span>
              <span class="text-sm font-semibold text-slate-600">Class: ${selectedClass}</span>
              <span class="text-sm font-semibold text-slate-600">Date: ${currentExam.date}</span>
           </div>
        </div>
        
        <table class="w-full border-collapse border border-slate-900 text-xs relative z-10">
          <thead>
            <tr class="bg-slate-200 text-slate-900">
              <th class="border border-slate-900 p-2 w-10">Sr</th>
              <th class="border border-slate-900 p-2 w-16">Roll No</th>
              <th class="border border-slate-900 p-2 text-left">Student Name</th>
              ${consolidatedSubjects.map(s => {
                  const subHeader = s.evaluationType === 'grade' 
                    ? `<div class="text-[9px] font-semibold mt-1 text-slate-500">Grade</div>`
                    : `<div class="text-[9px] font-semibold mt-1 text-slate-600">Max: ${s.maxMarks}</div>`;
                  
                  return `<th class="border border-slate-900 p-2 text-center align-top min-w-[60px]">${s.name}${subHeader}</th>`;
              }).join('')}
              <th class="border border-slate-900 p-2 w-16 bg-slate-100 align-top">Total<div class="text-[9px] font-semibold mt-1 text-slate-800">Max: ${totalMax}</div></th>
              <th class="border border-slate-900 p-2 w-16 bg-slate-200 align-middle">%</th>
            </tr>
          </thead>
          <tbody>
            ${sortedStudents.map((student, index) => {
              const totalObtained = calculateTotalObtained(student.id);
              const percentage = calculatePercentage(student.id);
              const result = getStudentResult(student.id);
              
              return `
              <tr class="${index % 2 === 0 ? 'bg-white' : 'bg-slate-50'}">
                <td class="border border-slate-900 p-2 text-center text-slate-500">${index + 1}</td>
                <td class="border border-slate-900 p-2 text-center font-mono">${student.rollNo}</td>
                <td class="border border-slate-900 p-2 uppercase font-semibold text-slate-800">${student.name}</td>
                ${consolidatedSubjects.map(sub => {
                   let displayVal: string | number = 0;
                   if (sub.evaluationType === 'grade') {
                      const val = result.marks?.[sub.sourceIds[0]];
                      displayVal = (val === undefined || val === '') ? '-' : val;
                   } else {
                      let total = 0;
                      let hasVal = false;
                      sub.sourceIds.forEach(id => {
                          const v = result.marks?.[id];
                          if (v !== undefined && v !== '' && !isNaN(Number(v))) {
                              total += Number(v);
                              hasVal = true;
                          }
                      });
                      displayVal = hasVal ? total : 0;
                   }
                   return `<td class="border border-slate-900 p-2 text-center text-slate-700">${displayVal}</td>`;
                }).join('')}
                <td class="border border-slate-900 p-2 text-center font-bold bg-slate-100 text-slate-900">${totalObtained}</td>
                <td class="border border-slate-900 p-2 text-center font-bold bg-slate-200 text-slate-900">${percentage}%</td>
              </tr>
              `;
            }).join('')}
          </tbody>
        </table>
        
        <div class="flex justify-between mt-12 px-12 relative z-10">
           <div class="text-center">
             <div class="w-32 border-b-2 border-slate-900 mb-2"></div>
             <span class="text-xs font-bold uppercase text-slate-600">Principal</span>
           </div>
           <div class="text-center">
             <div class="w-32 border-b-2 border-slate-900 mb-2"></div>
             <span class="text-xs font-bold uppercase text-slate-600">Class Teacher</span>
           </div>
        </div>
      </div>
    `;
  };

  const printClassResultSheet = () => {
    const content = generateClassSheetHtml();
    const printArea = document.getElementById('print-area');
    if (printArea && content) {
      printArea.innerHTML = content;
      window.print();
    }
  };

  const handlePreviewSheet = () => {
    const content = generateClassSheetHtml();
    if(content) {
      setPreviewContent(content);
      setIsPreviewOpen(true);
    }
  };

  return (
    <div className="space-y-6">
      {/* Hidden Print Area */}
      <div id="print-area" className="print-only fixed inset-0 z-[9999] bg-white text-black p-0 m-0 w-full h-full"></div>

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-4 rounded-xl shadow-sm border border-slate-200 no-print">
        <div className="flex-1">
          <h2 className="text-xl font-bold text-slate-800">Results & Reports</h2>
          <p className="text-sm text-slate-500">Manage exams and generate result PDFs</p>
        </div>
        
        <div className="flex flex-col sm:flex-row gap-3">
          <select
            value={selectedClass}
            onChange={(e) => setSelectedClass(e.target.value)}
            className="px-3 py-2 bg-white border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
          >
            {CLASSES.map(c => <option key={c.value} value={c.value}>{c.label}</option>)}
          </select>

          {classExams.length > 0 && (
             <div className="relative">
                <select
                  value={selectedExamId}
                  onChange={(e) => setSelectedExamId(e.target.value)}
                  className="w-full sm:w-48 px-3 py-2 bg-indigo-50 border border-indigo-200 text-indigo-700 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 font-medium"
                >
                  {classExams.map(e => <option key={e.id} value={e.id}>{e.title}</option>)}
                </select>
             </div>
          )}
          
          {currentExam && (
            <div className="flex gap-2">
              <button
                onClick={handleSaveMarks}
                className="flex items-center gap-2 bg-indigo-600 text-white px-4 py-2 rounded-lg hover:bg-indigo-700 transition-colors text-sm font-medium shadow-sm"
              >
                <Save size={16} />
                <span className="hidden sm:inline">Save</span>
              </button>
              
               <button
                  onClick={() => setIsAddSubjectModalOpen(true)}
                  className="flex items-center gap-2 bg-white text-slate-700 px-3 py-2 rounded-lg hover:bg-slate-50 transition-colors text-sm font-medium border border-slate-300"
                  title="Add Custom Subject (e.g. Art, PE)"
               >
                 <BookPlus size={16} />
                 <span className="hidden sm:inline">Add Sub</span>
               </button>

              <div className="flex gap-1">
                 <button
                    onClick={handlePreviewSheet}
                    className="flex items-center gap-2 bg-indigo-50 text-indigo-700 px-3 py-2 rounded-l-lg hover:bg-indigo-100 transition-colors text-sm font-medium border border-indigo-200"
                    title="Preview Class Sheet"
                 >
                   <Eye size={16} />
                 </button>
                 <button
                   onClick={printClassResultSheet}
                   className="flex items-center gap-2 bg-indigo-50 text-indigo-700 px-3 py-2 rounded-r-lg hover:bg-indigo-100 transition-colors text-sm font-medium border-y border-r border-indigo-200"
                 >
                   <FileText size={16} />
                   <span className="hidden sm:inline">Sheet</span>
                 </button>
              </div>

               <button
                 onClick={handleExportToExcel}
                 className="flex items-center gap-2 bg-slate-50 text-slate-700 px-3 py-2 rounded-lg hover:bg-slate-100 transition-colors text-sm font-medium border border-slate-300"
                 title="Export to Excel"
               >
                 <FileDown size={16} />
               </button>

            </div>
          )}

          <div className="flex gap-2">
            <button
              onClick={() => setIsManageExamsOpen(true)}
              className="flex items-center gap-2 bg-white text-slate-700 px-3 py-2 rounded-lg hover:bg-slate-50 transition-colors text-sm font-medium border border-slate-300"
              title="Manage Exams"
            >
              <List size={16} />
              <span className="hidden sm:inline">Exams</span>
            </button>
            <button
              onClick={handleOpenCreateModal}
              className="flex items-center gap-2 bg-indigo-600 text-white px-4 py-2 rounded-lg hover:bg-indigo-700 transition-colors text-sm font-medium whitespace-nowrap"
            >
              <Plus size={16} />
              New Exam
            </button>
          </div>
        </div>
      </div>

      <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden no-print">
         {filteredStudents.length === 0 ? (
           <div className="p-12 text-center text-slate-500">No students in this class. Add students first.</div>
         ) : classExams.length === 0 ? (
           <div className="p-12 text-center flex flex-col items-center">
             <p className="text-slate-500 mb-4">No exams created for {selectedClass} yet.</p>
             <button
              onClick={handleOpenCreateModal}
              className="flex items-center gap-2 bg-indigo-600 text-white px-4 py-2 rounded-lg hover:bg-indigo-700 transition-colors text-sm font-medium"
             >
               <Plus size={16} />
               Create First Exam
             </button>
           </div>
         ) : !currentExam ? (
           <div className="p-12 text-center text-slate-500">Select an exam to view results.</div>
         ) : (
           <div className="overflow-x-auto">
             <table className="w-full text-left text-sm">
               <thead className="bg-slate-50 text-slate-700 font-semibold border-b border-slate-200">
                 <tr>
                   <th className="px-4 py-4 min-w-[150px]">Student</th>
                   {activeSubjects.map(sub => (
                     <th key={sub.id} className="px-2 py-4 text-center min-w-[100px] align-top relative group">
                       <div className="flex flex-col items-center gap-1">
                         <span>{sub.name}</span>
                         <div className="flex items-center justify-center gap-1 text-xs font-medium text-slate-700 mt-1">
                           {sub.evaluationType === 'grade' ? (
                              <span className="text-slate-400 font-bold bg-slate-100 px-2 py-1 rounded text-[10px]">GRADE</span>
                           ) : (
                              <>
                                <span className="text-slate-500 text-[10px] uppercase">Max:</span>
                                <input 
                                    type="number"
                                    className="w-12 bg-white border border-slate-300 rounded px-1 text-center focus:outline-none focus:border-indigo-500 text-xs py-1 font-bold text-slate-900"
                                    value={sub.maxMarks}
                                    onChange={(e) => handleMaxMarkChange(sub.id, e.target.value)}
                                    title="Edit Max Marks for this Exam"
                                />
                              </>
                           )}
                         </div>
                       </div>
                       {/* Delete Button for ALL subjects (Standard or Custom) */}
                       <button 
                         onClick={() => handleDeleteSubject(sub)}
                         className="absolute top-2 right-2 text-slate-300 hover:text-red-500 hover:bg-red-50 rounded-full p-1 opacity-0 group-hover:opacity-100 transition-all"
                         title="Remove Subject from Exam"
                       >
                         <X size={12} />
                       </button>
                     </th>
                   ))}
                   <th className="px-4 py-4 text-center w-28 align-middle">Total</th>
                   <th className="px-4 py-4 text-center w-24 align-middle">Percentage</th>
                   <th className="px-4 py-4 w-64 align-middle">AI Remarks</th>
                   <th className="px-4 py-4 text-right align-middle">Actions</th>
                 </tr>
               </thead>
               <tbody className="divide-y divide-slate-100">
                 {filteredStudents.map(student => {
                   const result = getStudentResult(student.id);
                   const totalMax = calculateTotalMax();
                   return (
                     <tr key={student.id} className="hover:bg-slate-50">
                       <td className="px-4 py-4 font-medium">
                         {student.name}
                         <div className="text-xs text-slate-400">Roll: {student.rollNo}</div>
                       </td>
                       {activeSubjects.map(sub => (
                         <td key={sub.id} className="px-2 py-4">
                           <input
                             type="text"
                             value={result.marks?.[sub.id] ?? ''}
                             onChange={(e) => handleMarkChange(student.id, sub.id, e.target.value)}
                             className="w-full text-center p-1.5 bg-white border border-slate-200 rounded-md focus:ring-2 focus:ring-indigo-500 outline-none text-slate-700 uppercase"
                             placeholder={sub.evaluationType === 'grade' ? 'Gr' : '-'}
                             maxLength={sub.evaluationType === 'grade' ? 2 : 6}
                           />
                         </td>
                       ))}
                       <td className="px-4 py-4 text-center">
                          <div className="flex flex-col">
                             <span className="font-bold text-slate-900">{calculateTotalObtained(student.id)}</span>
                             <span className="text-[10px] text-slate-400 font-medium">/ {totalMax}</span>
                          </div>
                       </td>
                       <td className="px-4 py-4 text-center font-bold text-slate-700">
                         {calculatePercentage(student.id)}%
                       </td>
                       <td className="px-4 py-4">
                         <div className="relative">
                           {result.aiRemark ? (
                             <p className="text-xs text-slate-600 italic line-clamp-2" title={result.aiRemark}>"{result.aiRemark}"</p>
                           ) : (
                             <span className="text-xs text-slate-300">No remarks</span>
                           )}
                           
                           <button
                            onClick={() => handleGenerateRemark(student)}
                            disabled={loadingAi === student.id}
                            className="mt-1 flex items-center gap-1 text-[10px] text-indigo-600 font-medium hover:underline disabled:opacity-50"
                           >
                             <Wand2 size={10} />
                             {loadingAi === student.id ? 'Generating...' : 'Auto-Generate'}
                           </button>
                         </div>
                       </td>
                       <td className="px-4 py-4 text-right">
                         {currentExam.type !== 'Class Test' && (
                           <button 
                             onClick={() => printReportCard(student)}
                             className="inline-flex items-center gap-2 px-3 py-1.5 bg-white text-slate-700 border border-slate-300 text-xs rounded-md hover:bg-slate-50 transition-colors"
                           >
                             <Printer size={14} />
                             Print
                           </button>
                         )}
                       </td>
                     </tr>
                   );
                 })}
               </tbody>
             </table>
           </div>
         )}
      </div>

      {/* Save Success Toast */}
      {showSaveSuccess && (
        <div className="fixed bottom-6 right-6 bg-slate-800 text-white px-4 py-3 rounded-lg shadow-lg flex items-center gap-3 animate-in slide-in-from-bottom-5 duration-300 z-[100]">
          <CheckCircle2 size={20} />
          <span className="font-medium">Marks saved successfully!</span>
        </div>
      )}

      {/* New Exam Modal */}
      {isExamModalOpen && (
        <div className="fixed inset-0 bg-slate-900/20 backdrop-blur-sm flex items-center justify-center z-50 p-4 no-print">
          <div className="bg-white rounded-xl shadow-xl max-w-sm w-full p-6 animate-in fade-in zoom-in duration-200">
            <h3 className="text-lg font-bold mb-4">Create New Exam</h3>
            <div className="space-y-4">
               <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">Exam Title</label>
                  <input
                    type="text"
                    value={newExamTitle}
                    onChange={(e) => setNewExamTitle(e.target.value)}
                    className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 outline-none"
                    placeholder="e.g. Unit Test 1"
                    autoFocus
                  />
               </div>
               <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">Exam Type</label>
                  <select
                    value={newExamType}
                    onChange={(e) => setNewExamType(e.target.value as any)}
                    className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 outline-none"
                  >
                    <option value="1st Unit Test">1st Unit Test</option>
                    <option value="1st Semester">1st Semester</option>
                    <option value="2nd Unit Test">2nd Unit Test</option>
                    <option value="2nd Semester">2nd Semester</option>
                    <option value="Class Test">Class Test</option>
                    <option value="Other">Other</option>
                  </select>
               </div>
               
               {newExamType === 'Class Test' && (
                 <div className="bg-white p-3 rounded-lg border border-slate-200">
                    <label className="block text-xs font-bold text-slate-700 mb-2 uppercase tracking-wide">Select Subjects</label>
                    <div className="space-y-2 max-h-32 overflow-y-auto">
                      {getSubjectsForClass(selectedClass).map(subject => (
                        <label key={subject.id} className="flex items-center gap-2 text-sm text-slate-700 cursor-pointer">
                          <input 
                            type="checkbox"
                            checked={selectedSubjectIds.includes(subject.id)}
                            onChange={(e) => {
                              if (e.target.checked) {
                                setSelectedSubjectIds(prev => [...prev, subject.id]);
                              } else {
                                setSelectedSubjectIds(prev => prev.filter(id => id !== subject.id));
                              }
                            }}
                            className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                          />
                          {subject.name}
                        </label>
                      ))}
                    </div>
                 </div>
               )}

               <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">Date</label>
                  <input
                    type="date"
                    value={newExamDate}
                    onChange={(e) => setNewExamDate(e.target.value)}
                    className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 outline-none"
                  />
               </div>
            </div>
             <div className="mt-6 flex justify-end gap-3">
              <button 
                onClick={() => setIsExamModalOpen(false)}
                className="px-4 py-2 text-slate-600 hover:bg-slate-100 rounded-lg"
              >
                Cancel
              </button>
              <button 
                onClick={handleCreateExam}
                disabled={!newExamTitle || (newExamType === 'Class Test' && selectedSubjectIds.length === 0)}
                className="px-4 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 disabled:opacity-50"
              >
                Create
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Add Custom Subject Modal */}
      {isAddSubjectModalOpen && (
        <div className="fixed inset-0 bg-slate-900/20 backdrop-blur-sm flex items-center justify-center z-50 p-4 no-print">
          <div className="bg-white rounded-xl shadow-xl max-w-sm w-full p-6 animate-in fade-in zoom-in duration-200">
            <h3 className="text-lg font-bold mb-4">Add Custom Subject</h3>
            <p className="text-sm text-slate-500 mb-4">Add a new subject (e.g., Drawing, PE, Craft) to this exam only.</p>
            <div className="space-y-4">
               <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">Subject Name</label>
                  <input
                    type="text"
                    value={customSubjectName}
                    onChange={(e) => setCustomSubjectName(e.target.value)}
                    className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 outline-none"
                    placeholder="e.g. Drawing"
                    autoFocus
                  />
               </div>
               
               <div>
                  <label className="block text-sm font-medium text-slate-700 mb-2">Evaluation Type</label>
                  <div className="flex gap-4">
                     <label className="flex items-center gap-2 cursor-pointer">
                        <input 
                           type="radio"
                           name="subjectType"
                           checked={customSubjectType === 'marks'}
                           onChange={() => setCustomSubjectType('marks')}
                           className="text-indigo-600 focus:ring-indigo-500"
                        />
                        <span className="text-sm text-slate-700">Marks (Numeric)</span>
                     </label>
                     <label className="flex items-center gap-2 cursor-pointer">
                        <input 
                           type="radio"
                           name="subjectType"
                           checked={customSubjectType === 'grade'}
                           onChange={() => setCustomSubjectType('grade')}
                           className="text-indigo-600 focus:ring-indigo-500"
                        />
                        <span className="text-sm text-slate-700">Grades (A, B, C...)</span>
                     </label>
                  </div>
               </div>

               {customSubjectType === 'marks' && (
                  <div className="animate-in fade-in slide-in-from-top-2 duration-200">
                      <label className="block text-sm font-medium text-slate-700 mb-1">Max Marks</label>
                      <input
                        type="number"
                        value={customSubjectMaxMarks}
                        onChange={(e) => setCustomSubjectMaxMarks(e.target.value)}
                        className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 outline-none"
                        placeholder="50"
                      />
                  </div>
               )}
            </div>
             <div className="mt-6 flex justify-end gap-3">
              <button 
                onClick={() => setIsAddSubjectModalOpen(false)}
                className="px-4 py-2 text-slate-600 hover:bg-slate-100 rounded-lg"
              >
                Cancel
              </button>
              <button 
                onClick={handleAddCustomSubject}
                disabled={!customSubjectName}
                className="px-4 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 disabled:opacity-50"
              >
                Add Subject
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Manage Exams Modal */}
      {isManageExamsOpen && (
        <div className="fixed inset-0 bg-slate-900/20 backdrop-blur-sm flex items-center justify-center z-50 p-4 no-print">
          <div className="bg-white rounded-xl shadow-xl max-w-md w-full p-6 animate-in fade-in zoom-in duration-200">
             <div className="flex items-center justify-between mb-4">
               <h3 className="text-lg font-bold">Manage Exams</h3>
               <button onClick={() => setIsManageExamsOpen(false)} className="text-slate-400 hover:text-slate-600">
                 <X size={20} />
               </button>
             </div>
             
             <p className="text-sm text-slate-500 mb-4">
               Viewing last 10 exams for {selectedClass}. Deleting an exam removes all associated results.
             </p>

             <div className="space-y-2 max-h-[400px] overflow-y-auto">
               {classExams.length === 0 && (
                 <div className="text-center text-slate-400 py-4 italic">No exams created yet.</div>
               )}
               {/* Sort by creation (assuming simple list order is creation order for now, reversing to see latest) */}
               {[...classExams].reverse().slice(0, 10).map(exam => (
                 <div key={exam.id} className="flex items-center justify-between p-3 bg-white border border-slate-200 rounded-lg hover:border-slate-300 transition-colors">
                    <div className="flex-1">
                       <div className="font-bold text-slate-800 text-sm">{exam.title}</div>
                       <div className="flex gap-2 text-xs text-slate-500">
                          <span>{exam.type}</span>
                          <span>•</span>
                          <span>{exam.date}</span>
                       </div>
                    </div>
                    <button 
                      onClick={() => handleDeleteExam(exam.id)}
                      className="text-slate-400 hover:text-red-600 p-2 rounded hover:bg-red-50 transition-colors"
                      title="Delete Exam"
                    >
                      <Trash2 size={16} />
                    </button>
                 </div>
               ))}
             </div>
             
             <div className="mt-6 flex justify-end">
                <button 
                  onClick={() => setIsManageExamsOpen(false)}
                  className="px-4 py-2 bg-slate-100 text-slate-700 rounded-lg hover:bg-slate-200"
                >
                  Close
                </button>
             </div>
          </div>
        </div>
      )}

      {/* Preview Modal */}
      {isPreviewOpen && (
        <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm flex items-center justify-center z-[100] p-4 no-print">
          <div className="bg-white rounded-xl shadow-2xl max-w-6xl w-full h-[90vh] flex flex-col animate-in fade-in zoom-in duration-200">
             <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 bg-slate-50 rounded-t-xl">
               <h3 className="text-lg font-bold text-slate-800 flex items-center gap-2">
                 <Eye size={20} className="text-indigo-600"/>
                 Preview Class Result Sheet
               </h3>
               <div className="flex gap-3">
                 <button 
                   onClick={() => {
                     setIsPreviewOpen(false);
                     setTimeout(printClassResultSheet, 100);
                   }}
                   className="flex items-center gap-2 bg-indigo-600 text-white px-4 py-2 rounded-lg hover:bg-indigo-700 transition-colors text-sm font-medium"
                 >
                   <Printer size={16} /> Print
                 </button>
                 <button 
                   onClick={() => setIsPreviewOpen(false)}
                   className="text-slate-400 hover:text-slate-600 p-2 hover:bg-slate-100 rounded-full transition-colors"
                 >
                   <X size={24} />
                 </button>
               </div>
             </div>
             
             <div className="flex-1 overflow-auto p-8 bg-slate-100">
                <div 
                  className="bg-white shadow-lg mx-auto max-w-[297mm] min-h-[210mm] origin-top transform transition-transform"
                  dangerouslySetInnerHTML={{ __html: previewContent }}
                />
             </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default ResultsManager;