import React, { useState, useEffect } from 'react';
import { TabView, Student, AttendanceRecord, StudentResult, CLASSES, Exam, CustomFieldDefinition, Holiday, AnnualRecord } from './types';
import StudentManager from './components/StudentManager';
import AttendanceTracker from './components/AttendanceTracker';
import ResultsManager from './components/ResultsManager';
import AnnualResultsManager from './components/AnnualResultsManager';
import { Users, CalendarCheck, GraduationCap, LayoutDashboard, FileBadge } from 'lucide-react';

const App: React.FC = () => {
  const [activeTab, setActiveTab] = useState<TabView>('students');
  const [selectedClass, setSelectedClass] = useState<string>('Class 10');
  
  // App State (Persisted in LocalStorage)
  const [students, setStudents] = useState<Student[]>(() => {
    const saved = localStorage.getItem('et_students');
    if (saved) return JSON.parse(saved);
    
    // Generate Sample Students for each class if no data exists
    const samples: Student[] = [
      { id: 's-nursery', name: 'Aarav Patel', rollNo: '1', className: 'Nursery', dob: '2020-05-12', address: 'Sector 10, Vashi', phone: '9988776655' },
      { id: 's-jrkg', name: 'Ishaan Sharma', rollNo: '1', className: 'Jr. KG', dob: '2019-08-22', address: 'Koparkhairane', phone: '9988776655' },
      { id: 's-srkg', name: 'Sara Khan', rollNo: '1', className: 'Sr. KG', dob: '2018-11-05', address: 'Ghansoli', phone: '9988776655' },
      { id: 's-1', name: 'Vihaan Gupta', rollNo: '101', className: 'Class 1', dob: '2017-02-15', address: 'Airoli', phone: '9988776655' },
      { id: 's-2', name: 'Ananya Desai', rollNo: '201', className: 'Class 2', dob: '2016-06-30', address: 'Nerul', phone: '9988776655' },
      { id: 's-3', name: 'Rohan Joshi', rollNo: '301', className: 'Class 3', dob: '2015-09-10', address: 'Belapur', phone: '9988776655' },
      { id: 's-4', name: 'Zara Shaikh', rollNo: '401', className: 'Class 4', dob: '2014-12-01', address: 'Sanpada', phone: '9988776655' },
      { id: 's-5', name: 'Kabir Singh', rollNo: '501', className: 'Class 5', dob: '2014-03-25', address: 'Juinagar', phone: '9988776655' },
      { id: 's-6', name: 'Meera Iyer', rollNo: '601', className: 'Class 6', dob: '2013-07-14', address: 'Kharghar', phone: '9988776655' },
      { id: 's-7', name: 'Aryan Patil', rollNo: '701', className: 'Class 7', dob: '2012-10-09', address: 'Panvel', phone: '9988776655' },
      { id: 's-8', name: 'Diya Mehta', rollNo: '801', className: 'Class 8', dob: '2011-01-20', address: 'Kamothe', phone: '9988776655' },
      { id: 's-9', name: 'Arjun Kulkarni', rollNo: '901', className: 'Class 9', dob: '2010-04-18', address: 'Seawoods', phone: '9988776655' },
      { id: 'sample-10th-stud', name: 'Arjun Mehta', rollNo: '101', className: 'Class 10', dob: '2009-08-15', placeOfBirth: 'Nagpur', address: '42, Civil Lines, Nagpur', phone: '9988776655', alternatePhone: '9988776600' }
    ];
    return samples;
  });
  
  const [attendance, setAttendance] = useState<AttendanceRecord[]>(() => {
    const saved = localStorage.getItem('et_attendance');
    return saved ? JSON.parse(saved) : [];
  });

  const [results, setResults] = useState<StudentResult[]>(() => {
    const saved = localStorage.getItem('et_results');
    return saved ? JSON.parse(saved) : [];
  });

  const [exams, setExams] = useState<Exam[]>(() => {
    const saved = localStorage.getItem('et_exams');
    return saved ? JSON.parse(saved) : [];
  });

  const [customFieldDefs, setCustomFieldDefs] = useState<CustomFieldDefinition[]>(() => {
    const saved = localStorage.getItem('et_custom_fields');
    return saved ? JSON.parse(saved) : [];
  });

  const [holidays, setHolidays] = useState<Holiday[]>(() => {
    const saved = localStorage.getItem('et_holidays');
    return saved ? JSON.parse(saved) : [];
  });
  
  const [annualRecords, setAnnualRecords] = useState<AnnualRecord[]>(() => {
    const saved = localStorage.getItem('et_annual_records');
    return saved ? JSON.parse(saved) : [];
  });

  // Effects for Persistence
  useEffect(() => localStorage.setItem('et_students', JSON.stringify(students)), [students]);
  useEffect(() => localStorage.setItem('et_attendance', JSON.stringify(attendance)), [attendance]);
  useEffect(() => localStorage.setItem('et_results', JSON.stringify(results)), [results]);
  useEffect(() => localStorage.setItem('et_exams', JSON.stringify(exams)), [exams]);
  useEffect(() => localStorage.setItem('et_custom_fields', JSON.stringify(customFieldDefs)), [customFieldDefs]);
  useEffect(() => localStorage.setItem('et_holidays', JSON.stringify(holidays)), [holidays]);
  useEffect(() => localStorage.setItem('et_annual_records', JSON.stringify(annualRecords)), [annualRecords]);

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col no-print">
      {/* Header */}
      <header className="bg-white border-b border-slate-200 sticky top-0 z-40 shadow-sm">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-3 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="bg-indigo-600 p-2.5 rounded-lg text-white shadow-sm hidden sm:block">
              <LayoutDashboard size={24} />
            </div>
            <div>
              <div className="text-[10px] font-bold text-indigo-600 uppercase tracking-wider mb-0.5">Shree Ganesh Education Academy's</div>
              <div className="flex flex-col">
                <h1 className="text-lg sm:text-xl font-bold text-slate-900 leading-tight">
                  Indrayani International School
                </h1>
                <h1 className="text-lg sm:text-xl font-bold text-slate-900 leading-tight">
                  Indrayani English Medium School
                </h1>
              </div>
            </div>
          </div>
          <div className="text-right hidden md:block">
            <div className="text-xs text-indigo-600 font-bold bg-indigo-50 px-2 py-1 rounded-full inline-block mb-1">Academic Session 2023-2024</div>
            <div className="text-[10px] text-slate-400">Navi Mumbai</div>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8">
        
        {/* Tab Navigation */}
        <div className="flex flex-wrap space-x-1 bg-white p-1.5 rounded-xl mb-8 mx-auto sm:mx-0 shadow-sm border border-slate-200">
          <button
            onClick={() => setActiveTab('students')}
            className={`flex-1 flex items-center justify-center gap-2 py-2.5 px-2 text-sm font-bold rounded-lg transition-all ${
              activeTab === 'students' 
                ? 'bg-indigo-600 text-white shadow-md' 
                : 'text-slate-500 hover:text-indigo-600 hover:bg-indigo-50'
            }`}
          >
            <Users size={18} />
            <span className="hidden sm:inline">Students</span>
          </button>
          <button
            onClick={() => setActiveTab('attendance')}
            className={`flex-1 flex items-center justify-center gap-2 py-2.5 px-2 text-sm font-bold rounded-lg transition-all ${
              activeTab === 'attendance' 
                ? 'bg-indigo-600 text-white shadow-md' 
                : 'text-slate-500 hover:text-indigo-600 hover:bg-indigo-50'
            }`}
          >
            <CalendarCheck size={18} />
            <span className="hidden sm:inline">Attendance</span>
          </button>
          <button
            onClick={() => setActiveTab('results')}
            className={`flex-1 flex items-center justify-center gap-2 py-2.5 px-2 text-sm font-bold rounded-lg transition-all ${
              activeTab === 'results' 
                ? 'bg-indigo-600 text-white shadow-md' 
                : 'text-slate-500 hover:text-indigo-600 hover:bg-indigo-50'
            }`}
          >
            <GraduationCap size={18} />
            <span className="hidden sm:inline">Results</span>
          </button>
          <button
            onClick={() => setActiveTab('annual')}
            className={`flex-1 flex items-center justify-center gap-2 py-2.5 px-2 text-sm font-bold rounded-lg transition-all ${
              activeTab === 'annual' 
                ? 'bg-indigo-600 text-white shadow-md' 
                : 'text-slate-500 hover:text-indigo-600 hover:bg-indigo-50'
            }`}
          >
            <FileBadge size={18} />
            <span className="hidden sm:inline">Annual Results</span>
          </button>
        </div>

        {/* View Content */}
        <div className="animate-in fade-in slide-in-from-bottom-4 duration-300">
          {activeTab === 'students' && (
            <StudentManager 
              students={students} 
              setStudents={setStudents}
              selectedClass={selectedClass}
              setSelectedClass={setSelectedClass}
              customFieldDefs={customFieldDefs}
              setCustomFieldDefs={setCustomFieldDefs}
            />
          )}
          {activeTab === 'attendance' && (
            <AttendanceTracker
              students={students}
              attendance={attendance}
              setAttendance={setAttendance}
              selectedClass={selectedClass}
              setSelectedClass={setSelectedClass}
              holidays={holidays}
              setHolidays={setHolidays}
            />
          )}
          {activeTab === 'results' && (
            <ResultsManager 
              students={students}
              results={results}
              setResults={setResults}
              attendance={attendance}
              selectedClass={selectedClass}
              setSelectedClass={setSelectedClass}
              exams={exams}
              setExams={setExams}
            />
          )}
          {activeTab === 'annual' && (
            <AnnualResultsManager
               students={students}
               annualRecords={annualRecords}
               setAnnualRecords={setAnnualRecords}
               selectedClass={selectedClass}
               setSelectedClass={setSelectedClass}
               exams={exams}
               customFieldDefs={customFieldDefs}
            />
          )}
        </div>
      </main>

      <footer className="bg-white border-t border-slate-200 py-6 mt-auto">
        <div className="max-w-7xl mx-auto px-4 text-center text-sm text-slate-400">
          © 2024 Indrayani International School.
        </div>
      </footer>
    </div>
  );
};

export default App;