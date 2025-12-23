import React, { useState, useMemo, useEffect } from 'react';
import { Student, AnnualRecord, CLASSES, getSubjectsForClass, Exam, CustomFieldDefinition } from '../types';
import { Printer, Edit2, Plus, X, Save, CheckCircle2, Eye, Trash2, ArrowUp, ArrowDown, FileDown, Settings, ChevronDown } from 'lucide-react';

interface AnnualResultsManagerProps {
  students: Student[];
  annualRecords: AnnualRecord[];
  setAnnualRecords: React.Dispatch<React.SetStateAction<AnnualRecord[]>>;
  selectedClass: string;
  setSelectedClass: (cls: string) => void;
  exams: Exam[];
  customFieldDefs: CustomFieldDefinition[];
}

const AnnualResultsManager: React.FC<AnnualResultsManagerProps> = ({
  students,
  annualRecords,
  setAnnualRecords,
  selectedClass,
  setSelectedClass,
  exams,
  customFieldDefs
}) => {
  const [editingStudentId, setEditingStudentId] = useState<string | null>(null);
  const [showSaveSuccess, setShowSaveSuccess] = useState(false);
  const [newCustomSubject, setNewCustomSubject] = useState('');
  
  // PDF Report Settings State
  const [isReportSettingsOpen, setIsReportSettingsOpen] = useState(false);
  const [visibleCustomFieldIds, setVisibleCustomFieldIds] = useState<string[]>(() => {
    const saved = localStorage.getItem('et_annual_report_fields');
    return saved ? JSON.parse(saved) : [];
  });

  useEffect(() => {
    localStorage.setItem('et_annual_report_fields', JSON.stringify(visibleCustomFieldIds));
  }, [visibleCustomFieldIds]);
  
  // Preview State
  const [isPreviewOpen, setIsPreviewOpen] = useState(false);
  const [previewContent, setPreviewContent] = useState('');

  // Form State
  const [formData, setFormData] = useState<Partial<AnnualRecord>>({
    grades: {},
    remarks: '',
    hobbies: '',
    improvements: '',
    customSubjects: [],
    subjectOrder: [],
    medium: 'English'
  });

  const filteredStudents = students.filter(s => s.className === selectedClass);

  // Calculate unique custom subjects for this class across all existing records
  const classCustomSubjects = useMemo(() => {
    const studentIdsInClass = filteredStudents.map(s => s.id);
    const recordsInClass = annualRecords.filter(r => studentIdsInClass.includes(r.studentId));
    
    const subjects = new Set<string>();
    recordsInClass.forEach(r => {
      if (r.customSubjects) {
        r.customSubjects.forEach(s => subjects.add(s));
      }
    });
    return Array.from(subjects);
  }, [annualRecords, filteredStudents]);

  // Calculate subjects added via Exams for this class
  const examSubjects = useMemo(() => {
    const classExams = exams.filter(e => e.className === selectedClass);
    const subjects = new Set<string>();
    classExams.forEach(e => {
        if(e.customSubjects) {
            e.customSubjects.forEach(s => subjects.add(s.name));
        }
    });
    return Array.from(subjects);
  }, [exams, selectedClass]);

  const getRecord = (studentId: string) => {
    return annualRecords.find(r => r.studentId === studentId);
  };

  const updateMedium = (studentId: string, medium: 'English' | 'Semi') => {
    setAnnualRecords(prev => {
      const existing = prev.find(r => r.studentId === studentId);
      if (existing) {
        return prev.map(r => r.studentId === studentId ? { ...r, medium } : r);
      } else {
        // Create a new empty record with this medium
        const standardSubjects = getSubjectsForClass(selectedClass).map(s => s.name);
        const initialGrades: {[key: string]: string} = {};
        standardSubjects.forEach(s => initialGrades[s] = '');
        
        return [...prev, {
          studentId,
          academicYear: '2023-2024',
          grades: initialGrades,
          remarks: '',
          hobbies: '',
          improvements: '',
          customSubjects: [],
          subjectOrder: standardSubjects,
          medium
        }];
      }
    });
  };

  const openEditor = (studentId: string) => {
    const existing = getRecord(studentId);
    setEditingStudentId(studentId);
    
    const standardSubjects = getSubjectsForClass(selectedClass).map(s => s.name);
    // Unique list of all subjects available to this class (Standard + Global Custom + Exam Custom)
    const allAvailableSubjects = Array.from(new Set([
        ...standardSubjects, 
        ...classCustomSubjects,
        ...examSubjects
    ]));
    
    if (existing) {
      const mergedGrades = { ...existing.grades };
      
      // Ensure all available subjects are in grades object
      allAvailableSubjects.forEach(s => {
         if (mergedGrades[s] === undefined) mergedGrades[s] = '';
      });
      
      const currentOrder = existing.subjectOrder || Object.keys(existing.grades);
      // Append any new available subjects that aren't in the current order
      const missingInOrder = allAvailableSubjects.filter(s => !currentOrder.includes(s));
      
      // Merge custom subjects lists
      const mergedCustomSubjects = Array.from(new Set([...(existing.customSubjects || []), ...classCustomSubjects]));

      setFormData({
        ...existing,
        grades: mergedGrades,
        customSubjects: mergedCustomSubjects,
        subjectOrder: [...currentOrder, ...missingInOrder],
        medium: existing.medium || 'English'
      });
    } else {
      // New record
      const initialGrades: {[key: string]: string} = {};
      allAvailableSubjects.forEach(s => initialGrades[s] = '');
      
      setFormData({
        studentId,
        academicYear: '2023-2024',
        grades: initialGrades,
        remarks: '',
        hobbies: '',
        improvements: '',
        customSubjects: [...classCustomSubjects],
        subjectOrder: allAvailableSubjects, // Default order
        medium: 'English'
      });
    }
  };

  const handleSave = () => {
    if (!editingStudentId || !formData.grades) return;

    setAnnualRecords(prev => {
      const filtered = prev.filter(r => r.studentId !== editingStudentId);
      return [...filtered, {
        studentId: editingStudentId,
        academicYear: '2023-2024',
        grades: formData.grades as {[key:string]: string},
        remarks: formData.remarks || '',
        hobbies: formData.hobbies || '',
        improvements: formData.improvements || '',
        customSubjects: formData.customSubjects || [],
        subjectOrder: formData.subjectOrder || Object.keys(formData.grades || {}),
        medium: formData.medium as 'English' | 'Semi'
      }];
    });
    
    setShowSaveSuccess(true);
    setTimeout(() => setShowSaveSuccess(false), 2000);
    setEditingStudentId(null);
  };

  const handleAddCustomSubject = () => {
    if (!newCustomSubject.trim() || !formData.grades) return;
    
    const subjectName = newCustomSubject.trim();
    // Prevent duplicates
    if (formData.grades[subjectName] !== undefined) {
        alert("Subject already exists!");
        return;
    }

    setFormData(prev => ({
       ...prev,
       grades: { ...prev.grades, [subjectName]: '' },
       customSubjects: [...(prev.customSubjects || []), subjectName],
       subjectOrder: [...(prev.subjectOrder || Object.keys(prev.grades || {})), subjectName]
    }));
    setNewCustomSubject('');
  };

  const handleDeleteSubject = (subjectToDelete: string) => {
    if (!formData.grades) return;
    if (!window.confirm(`Remove '${subjectToDelete}' from this student's report?`)) return;

    const newGrades = { ...formData.grades };
    delete newGrades[subjectToDelete];

    const newCustomSubjects = (formData.customSubjects || []).filter(s => s !== subjectToDelete);
    const newSubjectOrder = (formData.subjectOrder || Object.keys(formData.grades)).filter(s => s !== subjectToDelete);

    setFormData(prev => ({
        ...prev,
        grades: newGrades,
        customSubjects: newCustomSubjects,
        subjectOrder: newSubjectOrder
    }));
  };

  const moveSubject = (index: number, direction: -1 | 1) => {
    const currentOrder = formData.subjectOrder || Object.keys(formData.grades || {});
    if (!currentOrder || currentOrder.length === 0) return;

    const newOrder = [...currentOrder];
    const newIndex = index + direction;

    if (newIndex < 0 || newIndex >= newOrder.length) return;

    // Swap
    [newOrder[index], newOrder[newIndex]] = [newOrder[newIndex], newOrder[index]];

    setFormData(prev => ({ ...prev, subjectOrder: newOrder }));
  };

  const getReportStyles = () => `
    <style>
      @page { size: A4 portrait; margin: 0; }
      body { -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; margin: 0; padding: 0;}
      
      .report-wrapper {
        page-break-after: always;
        width: 100%;
      }
      .report-wrapper:last-child {
        page-break-after: auto;
      }
      
      /* Screen preview styles */
      @media screen {
        .report-container {
           margin-bottom: 2rem;
           box-shadow: 0 4px 6px -1px rgb(0 0 0 / 0.1), 0 2px 4px -2px rgb(0 0 0 / 0.1);
        }
      }

      .report-container {
         width: 210mm;
         min-height: 296mm;
         padding: 10mm;
         box-sizing: border-box;
         position: relative;
         background: white;
         margin: 0 auto;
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
  `;

  const getReportBody = (student: Student, record: AnnualRecord) => {
    // Use stored order or fallback to keys
    const subjectsToRender = record.subjectOrder || Object.keys(record.grades);
    
    // Determine school name based on medium
    const schoolNameHtml = record.medium === 'Semi' 
        ? `<h1 class="text-2xl font-black text-slate-900 uppercase leading-tight tracking-tight mb-1" style="font-family: serif;">Indrayani International School</h1>`
        : `<h1 class="text-2xl font-black text-slate-900 uppercase leading-tight tracking-tight" style="font-family: serif;">Indrayani English Medium School</h1>`;

    // Construct additional custom fields HTML
    const customFieldsHtml = visibleCustomFieldIds.map(fid => {
      const def = customFieldDefs.find(d => d.id === fid);
      const val = student.customFields?.[fid];
      if (def && val) {
        return `<div class="flex items-baseline"><strong class="w-32 text-slate-700 truncate">${def.label}:</strong> <span class="uppercase font-semibold text-slate-900 border-b border-dotted border-slate-400 flex-1">${val}</span></div>`;
      }
      return '';
    }).join('');

    return `
        <div class="report-container">
          <div class="border-frame">
             
             <div class="text-center mb-8 relative z-10">
                <div class="inline-block px-4 mb-2">
                   <h4 class="text-xs font-bold text-slate-500 uppercase tracking-[0.2em]">Shree Ganesh Education Academy's</h4>
                </div>
                
                ${schoolNameHtml}
                
                <div class="mt-3 text-[10px] text-slate-600 max-w-lg mx-auto leading-relaxed font-medium">
                   Sector 18, Plot No. 23-26, Near Shivajirao Patil Garden, Koparkhairane, Navi Mumbai 400709
                </div>
                
                <div class="mt-6 flex items-center justify-center">
                    <div class="px-8 py-1.5 bg-slate-900 text-white rounded-full shadow-sm">
                       <h3 class="text-lg font-bold uppercase tracking-widest">Annual Result</h3>
                    </div>
                </div>
                <p class="text-xs font-semibold text-slate-500 uppercase mt-2">Academic Year 2023-2024</p>
             </div>
             
             <!-- Student Details -->
             <div class="relative z-10 bg-slate-50 p-4 rounded-lg border border-slate-200 mb-6">
               <div class="grid grid-cols-2 gap-x-8 gap-y-3 text-sm">
                 <div class="flex items-baseline"><strong class="w-32 text-slate-700">Student Name:</strong> <span class="uppercase font-semibold text-slate-900 border-b border-dotted border-slate-400 flex-1">${student.name}</span></div>
                 <div class="flex items-baseline"><strong class="w-32 text-slate-700">Roll Number:</strong> <span class="uppercase font-semibold text-slate-900 border-b border-dotted border-slate-400 flex-1">${student.rollNo}</span></div>
                 <div class="flex items-baseline"><strong class="w-32 text-slate-700">Class:</strong> <span class="uppercase font-semibold text-slate-900 border-b border-dotted border-slate-400 flex-1">${student.className}</span></div>
                 <div class="flex items-baseline"><strong class="w-32 text-slate-700">D.O.B:</strong> <span class="uppercase font-semibold text-slate-900 border-b border-dotted border-slate-400 flex-1">${student.dob || 'N/A'}</span></div>
                 ${customFieldsHtml}
               </div>
             </div>
             
             <!-- Grades Table -->
             <div class="flex-1">
                 <h3 class="font-bold text-slate-900 mb-2 text-sm uppercase tracking-wide border-b-2 border-slate-900 inline-block pb-1">Academic Performance</h3>
                 <table class="w-full border-collapse border border-slate-900 text-sm mb-8">
                   <thead>
                     <tr class="bg-slate-200 text-slate-900">
                       <th class="border border-slate-900 p-3 text-left font-bold uppercase w-2/3">Subject</th>
                       <th class="border border-slate-900 p-3 text-center font-bold uppercase w-1/3">Grade</th>
                     </tr>
                   </thead>
                   <tbody>
                     ${subjectsToRender.map((subject, idx) => `
                       <tr class="${idx % 2 === 0 ? 'bg-white' : 'bg-slate-50'}">
                         <td class="border border-slate-900 p-3 font-semibold text-slate-800">${subject}</td>
                         <td class="border border-slate-900 p-3 text-center font-bold text-slate-900 text-lg">${record.grades[subject] || '-'}</td>
                       </tr>
                     `).join('')}
                   </tbody>
                 </table>
                 
                 <!-- Other Sections -->
                 <div class="grid grid-cols-2 gap-6 mb-8">
                     <div class="border border-slate-900 p-4 rounded min-h-[100px]">
                        <h3 class="font-bold text-slate-900 mb-2 text-xs uppercase tracking-wide border-b border-slate-200 pb-1">Hobbies & Interests</h3>
                        <p class="text-sm text-slate-800 leading-relaxed">${record.hobbies || 'N/A'}</p>
                     </div>
                     <div class="border border-slate-900 p-4 rounded min-h-[100px]">
                        <h3 class="font-bold text-slate-900 mb-2 text-xs uppercase tracking-wide border-b border-slate-200 pb-1">Areas of Improvement</h3>
                        <p class="text-sm text-slate-800 leading-relaxed">${record.improvements || 'N/A'}</p>
                     </div>
                 </div>

                 <div class="mb-8">
                   <h3 class="font-bold text-slate-900 mb-2 text-xs uppercase tracking-wide">Teacher's Remarks</h3>
                   <div class="italic text-slate-800 p-4 border border-slate-300 bg-slate-50 rounded-lg min-h-[60px] text-sm relative">
                     <p class="relative z-10 px-2">${record.remarks || 'No remarks.'}</p>
                   </div>
                 </div>
             </div>
             
             <!-- Footer Signatures -->
             <div class="flex justify-between items-end mt-auto pt-4 px-8">
                <div class="text-center">
                  <div class="w-40 border-b-2 border-slate-800 mb-2"></div>
                  <span class="text-xs font-bold uppercase text-slate-600">Class Teacher</span>
                </div>
                
                <div class="text-center">
                  <div class="w-40 border-b-2 border-slate-800 mb-2"></div>
                  <span class="text-xs font-bold uppercase text-slate-600">Principal</span>
                </div>
             </div>
          </div>
        </div>
    `;
  };

  const generateAnnualReportHtml = (student: Student) => {
    const record = getRecord(student.id);
    if (!record) return null;
    return getReportStyles() + getReportBody(student, record);
  };

  const printAnnualReport = (student: Student) => {
    const content = generateAnnualReportHtml(student);
    if (!content) {
      alert("Please create an annual report for this student first.");
      return;
    }

    const printArea = document.getElementById('print-area');
    if (printArea) {
      printArea.innerHTML = content;
      window.print();
    }
  };

  const generateClassHtmlContent = () => {
    // Filter students who have a record
    const studentsWithRecords = filteredStudents.filter(s => getRecord(s.id));
    
    if (studentsWithRecords.length === 0) {
      alert("No annual result records found for this class. Please create results first.");
      return null;
    }

    let allContent = getReportStyles();
    
    studentsWithRecords.forEach(student => {
       const record = getRecord(student.id)!;
       allContent += `<div class="report-wrapper">` + getReportBody(student, record) + `</div>`;
    });
    return allContent;
  };

  const printAllClassReports = () => {
    const content = generateClassHtmlContent();
    if (!content) return;

    const printArea = document.getElementById('print-area');
    if (printArea) {
      printArea.innerHTML = content;
      window.print();
    }
  };

  const handlePreviewClassReports = () => {
    const content = generateClassHtmlContent();
    if (!content) return;
    
    setPreviewContent(content);
    setIsPreviewOpen(true);
  };

  const handlePreviewReport = (student: Student) => {
    const content = generateAnnualReportHtml(student);
    if (!content) {
      alert("Please create an annual report for this student first.");
      return;
    }
    setPreviewContent(content);
    setIsPreviewOpen(true);
  };

  const subjects = formData.subjectOrder || Object.keys(formData.grades || {});

  return (
    <div className="space-y-6">
      {/* Hidden Print Area */}
      <div id="print-area" className="print-only fixed inset-0 z-[9999] bg-white text-black p-0 m-0 w-full h-full"></div>

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-4 rounded-xl shadow-sm border border-slate-200 no-print">
        <div className="flex-1">
          <h2 className="text-xl font-bold text-slate-800">Annual Results</h2>
          <p className="text-sm text-slate-500">Create individual annual result sheets with grades.</p>
        </div>
        
        <div className="flex items-center gap-2">
            <select
                value={selectedClass}
                onChange={(e) => setSelectedClass(e.target.value)}
                className="px-3 py-2 bg-white border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
            >
                {CLASSES.map(c => <option key={c.value} value={c.value}>{c.label}</option>)}
            </select>
            
            <div className="flex gap-1">
               <button
                  onClick={() => setIsReportSettingsOpen(true)}
                  className="flex items-center gap-2 bg-slate-50 text-slate-700 px-3 py-2 rounded-l-lg hover:bg-slate-100 transition-colors text-sm font-medium border border-slate-200 shadow-sm"
                  title="Configure Custom Fields for Report"
               >
                 <Settings size={16} />
               </button>
               <button
                  onClick={handlePreviewClassReports}
                  className="flex items-center gap-2 bg-indigo-50 text-indigo-700 px-3 py-2 border-l border-indigo-200 hover:bg-indigo-100 transition-colors text-sm font-medium shadow-sm"
                  title="Preview entire class report"
               >
                 <Eye size={16} />
               </button>
               <button
                  onClick={printAllClassReports}
                  className="flex items-center gap-2 bg-indigo-600 text-white px-4 py-2 rounded-r-lg hover:bg-indigo-700 transition-colors text-sm font-medium shadow-sm"
                  title="Download consolidated PDF for the entire class"
               >
                  <FileDown size={16} />
                  <span className="hidden sm:inline">Download Class PDF</span>
               </button>
            </div>
        </div>
      </div>

      <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden no-print">
         {filteredStudents.length === 0 ? (
           <div className="p-12 text-center text-slate-500">No students in this class.</div>
         ) : (
           <table className="w-full text-left text-sm">
             <thead className="bg-slate-50 text-slate-700 font-semibold border-b border-slate-200">
               <tr>
                 <th className="px-6 py-4">Roll No</th>
                 <th className="px-6 py-4">Student Name</th>
                 <th className="px-6 py-4">Annual Status</th>
                 <th className="px-6 py-4 text-center">Medium</th>
                 <th className="px-6 py-4 text-right">Actions</th>
               </tr>
             </thead>
             <tbody className="divide-y divide-slate-100">
               {filteredStudents.map(student => {
                 const record = getRecord(student.id);
                 const hasRecord = !!record;
                 const medium = record?.medium || 'English'; // Default for display

                 return (
                   <tr key={student.id} className="hover:bg-slate-50">
                     <td className="px-6 py-4 font-mono text-slate-500">{student.rollNo}</td>
                     <td className="px-6 py-4 font-medium">{student.name}</td>
                     <td className="px-6 py-4">
                       {hasRecord ? (
                         <span className="inline-flex items-center gap-1 text-indigo-700 bg-indigo-50 px-2 py-1 rounded text-xs font-bold">
                           <CheckCircle2 size={12}/> Ready
                         </span>
                       ) : (
                         <span className="text-slate-400 text-xs italic">Not Created</span>
                       )}
                     </td>
                     <td className="px-6 py-4 text-center">
                        <div className="relative inline-block w-36">
                          <select
                              value={medium}
                              onChange={(e) => updateMedium(student.id, e.target.value as 'English' | 'Semi')}
                              className={`w-full appearance-none px-3 py-1.5 pr-8 text-xs font-bold rounded-md border shadow-sm focus:outline-none focus:ring-2 focus:ring-offset-1 transition-all cursor-pointer ${
                                  medium === 'English' 
                                  ? 'bg-white text-indigo-700 border-indigo-200 focus:ring-indigo-500' 
                                  : 'bg-white text-orange-700 border-orange-200 focus:ring-orange-500'
                              }`}
                          >
                              <option value="English">English</option>
                              <option value="Semi">Semi</option>
                          </select>
                          <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center px-2 text-slate-500">
                              <ChevronDown size={14} />
                          </div>
                        </div>
                     </td>
                     <td className="px-6 py-4 text-right flex justify-end gap-2">
                       <button 
                         onClick={() => openEditor(student.id)}
                         className="flex items-center gap-1 bg-indigo-50 text-indigo-700 px-3 py-1.5 rounded-lg hover:bg-indigo-100 transition-colors text-xs font-medium"
                       >
                         <Edit2 size={14} />
                         {hasRecord ? 'Edit' : 'Create'}
                       </button>
                       {hasRecord && (
                         <>
                           <button 
                             onClick={() => handlePreviewReport(student)}
                             className="flex items-center gap-1 bg-indigo-50 text-indigo-700 px-3 py-1.5 rounded-lg hover:bg-indigo-100 transition-colors text-xs font-medium border border-indigo-100"
                             title="Preview"
                           >
                             <Eye size={14} />
                           </button>
                           <button 
                             onClick={() => printAnnualReport(student)}
                             className="flex items-center gap-1 bg-white border border-slate-300 text-slate-700 px-3 py-1.5 rounded-lg hover:bg-slate-50 transition-colors text-xs font-medium"
                             title="Download PDF"
                           >
                             <FileDown size={14} />
                             Download
                           </button>
                         </>
                       )}
                     </td>
                   </tr>
                 );
               })}
             </tbody>
           </table>
         )}
      </div>

      {/* Editor Modal */}
      {editingStudentId && (
        <div className="fixed inset-0 bg-slate-900/20 backdrop-blur-sm flex items-center justify-center z-50 p-4 no-print">
          <div className="bg-white rounded-xl shadow-xl max-w-2xl w-full p-6 animate-in fade-in zoom-in duration-200 overflow-y-auto max-h-[90vh]">
            <div className="flex justify-between items-center mb-6 border-b border-slate-100 pb-4">
              <h3 className="text-lg font-bold text-slate-800">
                Annual Result: {students.find(s => s.id === editingStudentId)?.name}
              </h3>
              <button onClick={() => setEditingStudentId(null)} className="text-slate-400 hover:text-slate-600">
                <X size={24} />
              </button>
            </div>

            <div className="space-y-6">
               <div>
                  <h4 className="font-bold text-sm text-indigo-800 uppercase tracking-wide mb-3">Subject Grades</h4>
                  <p className="text-xs text-slate-500 mb-3">Use arrows to reorder subjects for the printed report.</p>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
                    {subjects.map((subject, index) => (
                      <div key={subject} className="relative group p-2 border border-slate-100 hover:border-indigo-200 rounded-lg transition-colors bg-slate-50 hover:bg-indigo-50/30">
                        <div className="flex justify-between items-start mb-2 gap-2">
                           <label className="block text-xs font-semibold text-slate-700 truncate w-full" title={subject}>{subject}</label>
                           <div className="flex gap-1">
                              <button 
                                type="button"
                                onClick={() => moveSubject(index, -1)}
                                disabled={index === 0}
                                className="text-slate-400 hover:text-indigo-600 disabled:opacity-30 disabled:hover:text-slate-400 transition-colors"
                                title="Move Up"
                              >
                                <ArrowUp size={12} />
                              </button>
                              <button 
                                type="button"
                                onClick={() => moveSubject(index, 1)}
                                disabled={index === subjects.length - 1}
                                className="text-slate-400 hover:text-indigo-600 disabled:opacity-30 disabled:hover:text-slate-400 transition-colors"
                                title="Move Down"
                              >
                                <ArrowDown size={12} />
                              </button>
                              <button 
                                type="button"
                                onClick={() => handleDeleteSubject(subject)}
                                className="text-slate-300 hover:text-red-500 transition-colors"
                                title="Remove Subject"
                              >
                                <X size={12} />
                              </button>
                           </div>
                        </div>
                        <input 
                          type="text" 
                          value={formData.grades?.[subject] || ''}
                          onChange={(e) => setFormData(prev => ({
                            ...prev,
                            grades: { ...prev.grades, [subject]: e.target.value.toUpperCase() }
                          }))}
                          className="w-full px-3 py-2 bg-white border border-slate-200 rounded text-center font-bold text-slate-900 uppercase focus:ring-2 focus:ring-indigo-500 outline-none"
                          maxLength={2}
                          placeholder="-"
                        />
                      </div>
                    ))}
                  </div>
                  
                  {/* Custom Subject Adder */}
                  <div className="mt-4 flex gap-2 items-center">
                     <input 
                        type="text"
                        value={newCustomSubject}
                        onChange={(e) => setNewCustomSubject(e.target.value)}
                        placeholder="New Subject (e.g. Music)"
                        className="px-3 py-2 text-sm border border-slate-300 rounded flex-1 focus:outline-none focus:border-indigo-500"
                        onKeyDown={(e) => e.key === 'Enter' && handleAddCustomSubject()}
                     />
                     <button 
                       onClick={handleAddCustomSubject}
                       type="button"
                       className="bg-indigo-50 text-indigo-700 px-3 py-2 rounded text-sm hover:bg-indigo-100 font-medium flex items-center gap-1"
                     >
                       <Plus size={14}/> Add
                     </button>
                  </div>
               </div>

               <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1">Hobbies & Interests</label>
                    <textarea 
                      value={formData.hobbies}
                      onChange={(e) => setFormData(prev => ({ ...prev, hobbies: e.target.value }))}
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 outline-none text-sm"
                      rows={3}
                      placeholder="Reading, Cricket..."
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1">Areas of Improvement</label>
                    <textarea 
                      value={formData.improvements}
                      onChange={(e) => setFormData(prev => ({ ...prev, improvements: e.target.value }))}
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 outline-none text-sm"
                      rows={3}
                      placeholder="Handwriting, Punctuality..."
                    />
                  </div>
               </div>

               <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">Remarks</label>
                  <textarea 
                    value={formData.remarks}
                    onChange={(e) => setFormData(prev => ({ ...prev, remarks: e.target.value }))}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 outline-none text-sm"
                    rows={2}
                    placeholder="Excellent performance..."
                  />
               </div>
            </div>

            <div className="mt-8 flex justify-end gap-3">
              <button 
                onClick={() => setEditingStudentId(null)}
                className="px-4 py-2 text-slate-600 hover:bg-slate-100 rounded-lg"
              >
                Cancel
              </button>
              <button 
                onClick={handleSave}
                className="px-6 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 font-medium shadow-sm flex items-center gap-2"
              >
                <Save size={18} /> Save Result
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Report Settings Modal */}
      {isReportSettingsOpen && (
        <div className="fixed inset-0 bg-slate-900/20 backdrop-blur-sm flex items-center justify-center z-[100] p-4 no-print">
          <div className="bg-white rounded-xl shadow-xl max-w-sm w-full p-6 animate-in fade-in zoom-in duration-200">
             <div className="flex items-center justify-between mb-4">
               <h3 className="text-lg font-bold text-slate-800">Report Card Fields</h3>
               <button onClick={() => setIsReportSettingsOpen(false)} className="text-slate-400 hover:text-slate-600">
                 <X size={20} />
               </button>
             </div>
             
             <p className="text-sm text-slate-500 mb-4">
               Select which custom fields (e.g. Father's Name) to display on the printed Annual Report.
             </p>

             <div className="space-y-2 max-h-[300px] overflow-y-auto mb-6">
                {customFieldDefs.length === 0 ? (
                   <p className="text-sm text-slate-400 italic text-center py-4">No custom fields defined in Student Manager.</p>
                ) : (
                   customFieldDefs.map(field => (
                      <label key={field.id} className="flex items-center gap-3 p-3 border border-slate-100 rounded-lg hover:bg-slate-50 cursor-pointer">
                         <input 
                           type="checkbox" 
                           checked={visibleCustomFieldIds.includes(field.id)}
                           onChange={(e) => {
                              if (e.target.checked) {
                                 setVisibleCustomFieldIds(prev => [...prev, field.id]);
                              } else {
                                 setVisibleCustomFieldIds(prev => prev.filter(id => id !== field.id));
                              }
                           }}
                           className="w-4 h-4 text-indigo-600 rounded focus:ring-indigo-500"
                         />
                         <span className="text-sm font-medium text-slate-800">{field.label}</span>
                      </label>
                   ))
                )}
             </div>
             
             <div className="flex justify-end">
                <button 
                  onClick={() => setIsReportSettingsOpen(false)}
                  className="px-4 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 text-sm font-medium"
                >
                  Done
                </button>
             </div>
          </div>
        </div>
      )}

      {/* Preview Modal */}
      {isPreviewOpen && (
        <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm flex items-center justify-center z-[100] p-4 no-print">
          <div className="bg-white rounded-xl shadow-2xl max-w-4xl w-full h-[90vh] flex flex-col animate-in fade-in zoom-in duration-200">
             <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 bg-slate-50 rounded-t-xl">
               <h3 className="text-lg font-bold text-slate-800 flex items-center gap-2">
                 <Eye size={20} className="text-indigo-600"/>
                 Preview Result
               </h3>
               <div className="flex gap-2">
                  <button 
                    onClick={() => {
                      setIsPreviewOpen(false);
                      setTimeout(() => {
                        const printArea = document.getElementById('print-area');
                        if (printArea) {
                           printArea.innerHTML = previewContent;
                           window.print();
                        }
                      }, 100);
                    }}
                    className="flex items-center gap-2 bg-indigo-600 text-white px-4 py-2 rounded-lg hover:bg-indigo-700 transition-colors text-sm font-medium"
                  >
                    <Printer size={16} /> Print/Download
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
                  className="mx-auto max-w-[210mm] origin-top transform transition-transform scale-90 sm:scale-100"
                  dangerouslySetInnerHTML={{ __html: previewContent }}
                />
             </div>
          </div>
        </div>
      )}

      {showSaveSuccess && (
        <div className="fixed bottom-6 right-6 bg-slate-800 text-white px-4 py-3 rounded-lg shadow-lg flex items-center gap-3 animate-in slide-in-from-bottom-5 duration-300 z-[100]">
          <CheckCircle2 size={20} />
          <span className="font-medium">Annual Result saved!</span>
        </div>
      )}
    </div>
  );
};

export default AnnualResultsManager;