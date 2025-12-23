import React, { useState } from 'react';
import { Student, AttendanceRecord, CLASSES, Holiday } from '../types';
import { Calendar, Check, X, BarChart3, UserCheck, UserX, CalendarOff, Plus, Trash2 } from 'lucide-react';

interface AttendanceTrackerProps {
  students: Student[];
  attendance: AttendanceRecord[];
  setAttendance: React.Dispatch<React.SetStateAction<AttendanceRecord[]>>;
  selectedClass: string;
  setSelectedClass: (cls: string) => void;
  holidays: Holiday[];
  setHolidays: React.Dispatch<React.SetStateAction<Holiday[]>>;
}

const AttendanceTracker: React.FC<AttendanceTrackerProps> = ({
  students,
  attendance,
  setAttendance,
  selectedClass,
  setSelectedClass,
  holidays,
  setHolidays
}) => {
  const [selectedDate, setSelectedDate] = useState<string>(new Date().toISOString().split('T')[0]);
  
  // UI States
  const [isReportsOpen, setIsReportsOpen] = useState(false);
  const [reportType, setReportType] = useState<'daily' | 'monthly'>('daily');
  const [isHolidayModalOpen, setIsHolidayModalOpen] = useState(false);
  
  // Monthly Report State
  const [reportMonth, setReportMonth] = useState<string>(new Date().toISOString().slice(0, 7)); // YYYY-MM

  // Holiday Modal State
  const [newHolidayName, setNewHolidayName] = useState('');
  const [newHolidayDate, setNewHolidayDate] = useState('');

  const filteredStudents = students.filter(s => s.className === selectedClass);

  const getStatus = (studentId: string) => {
    const record = attendance.find(r => r.studentId === studentId && r.date === selectedDate);
    return record?.present;
  };

  const currentDayHoliday = holidays.find(h => h.date === selectedDate);

  const markAll = (present: boolean) => {
    if (currentDayHoliday) return;

    const newRecords = filteredStudents.map(student => {
      const existing = attendance.find(r => r.studentId === student.id && r.date === selectedDate);
      if (existing) {
        return { ...existing, present };
      }
      return {
        id: crypto.randomUUID(),
        date: selectedDate,
        studentId: student.id,
        present
      };
    });

    setAttendance(prev => {
      const otherRecords = prev.filter(r => 
        r.date !== selectedDate || !filteredStudents.find(s => s.id === r.studentId)
      );
      return [...otherRecords, ...newRecords];
    });
  };
  
  const presentStudentsList = filteredStudents.filter(s => getStatus(s.id) === true);
  const absentStudentsList = filteredStudents.filter(s => getStatus(s.id) === false);
  
  const presentCount = presentStudentsList.length;
  const absentCount = absentStudentsList.length;

  const getClassStats = (className: string) => {
    const classStudents = students.filter(s => s.className === className);
    const total = classStudents.length;
    // Get all records for this date
    const dayRecords = attendance.filter(r => r.date === selectedDate);
    
    let present = 0;
    let absent = 0;
    
    classStudents.forEach(s => {
        const record = dayRecords.find(r => r.studentId === s.id);
        if (record?.present === true) present++;
        if (record?.present === false) absent++;
    });
    
    return { className, total, present, absent };
  };

  // --- Monthly Calculation Logic ---
  const getMonthlyStats = (student: Student) => {
    const [year, month] = reportMonth.split('-').map(Number);
    const daysInMonth = new Date(year, month, 0).getDate();
    
    let workingDays = 0;
    let presentDays = 0;
    let absentDays = 0;

    for (let day = 1; day <= daysInMonth; day++) {
       // Format YYYY-MM-DD
       const dateStr = `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
       const dateObj = new Date(year, month - 1, day);
       const isSunday = dateObj.getDay() === 0;
       const isHoliday = holidays.some(h => h.date === dateStr);
       
       if (!isSunday && !isHoliday) {
          workingDays++;
          
          const record = attendance.find(r => r.studentId === student.id && r.date === dateStr);
          if (record?.present === true) presentDays++;
          // Only count explicit absent, or treat no record as absent? 
          // Usually strict attendance treats missing record as absent if it was a working day.
          // For now, let's count explicit records to be safe, or simply Present / Working Days.
          if (record?.present === false) absentDays++;
       }
    }

    const percentage = workingDays > 0 ? ((presentDays / workingDays) * 100).toFixed(1) : '0.0';

    return { workingDays, presentDays, percentage };
  };

  // --- Holiday Management ---
  const handleAddHoliday = () => {
    if (!newHolidayName || !newHolidayDate) return;
    setHolidays(prev => [...prev, { id: crypto.randomUUID(), name: newHolidayName, date: newHolidayDate }]);
    setNewHolidayName('');
    setNewHolidayDate('');
  };

  const handleDeleteHoliday = (id: string) => {
    setHolidays(prev => prev.filter(h => h.id !== id));
  };

  return (
    <div className="space-y-6">
      <div className="bg-white p-4 rounded-xl shadow-sm border border-slate-200 flex flex-col md:flex-row gap-4 justify-between items-center">
        <div>
           <h2 className="text-xl font-bold text-slate-800">Attendance Tracker</h2>
           <p className="text-sm text-slate-500">Mark daily attendance</p>
        </div>
        
        <div className="flex flex-wrap items-center gap-4">
           <button 
             onClick={() => setIsHolidayModalOpen(true)}
             className="flex items-center gap-2 bg-rose-50 text-rose-700 px-3 py-2 rounded-lg border border-rose-100 hover:bg-rose-100 transition-colors text-sm font-medium"
           >
             <CalendarOff size={16} />
             Holidays
           </button>

           <button 
             onClick={() => setIsReportsOpen(true)}
             className="flex items-center gap-2 bg-indigo-50 text-indigo-700 px-3 py-2 rounded-lg border border-indigo-100 hover:bg-indigo-100 transition-colors text-sm font-medium"
           >
             <BarChart3 size={16} />
             Reports
           </button>

           <select
            value={selectedClass}
            onChange={(e) => setSelectedClass(e.target.value)}
            className="px-3 py-2 bg-white border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
          >
            {CLASSES.map(c => <option key={c.value} value={c.value}>{c.label}</option>)}
          </select>
          
          <div className="flex items-center gap-2 bg-white px-3 py-2 rounded-lg border border-slate-300">
            <Calendar size={16} className="text-slate-500"/>
            <input 
              type="date" 
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
              className="bg-transparent text-sm outline-none text-slate-700 font-medium"
            />
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Stats & Lists Column */}
        <div className="lg:col-span-1 space-y-4">
          {/* Stats Card */}
          <div className="bg-white p-6 rounded-xl shadow-sm border border-slate-200">
            <h3 className="text-sm font-semibold text-slate-500 uppercase tracking-wider mb-4">
              {currentDayHoliday ? (
                <span className="text-rose-600 flex items-center gap-2">
                  <CalendarOff size={16} />
                  Holiday: {currentDayHoliday.name}
                </span>
              ) : 'Class Summary'}
            </h3>
            
            <div className="flex items-center justify-between mb-2">
              <span className="text-slate-600">Total Students</span>
              <span className="font-bold text-slate-900">{filteredStudents.length}</span>
            </div>
             <div className="w-full bg-slate-100 rounded-full h-2 mb-6">
               <div className="bg-indigo-500 h-2 rounded-full" style={{ width: '100%' }}></div>
             </div>

             <div className="flex items-center justify-between mb-2">
              <span className="text-emerald-600 font-medium">Present</span>
              <span className="font-bold text-emerald-700">{presentCount}</span>
            </div>
             <div className="w-full bg-emerald-100 rounded-full h-2 mb-6">
               <div className="bg-emerald-500 h-2 rounded-full" style={{ width: `${(presentCount/filteredStudents.length || 0)*100}%` }}></div>
             </div>

             <div className="flex items-center justify-between mb-2">
              <span className="text-rose-600 font-medium">Absent</span>
              <span className="font-bold text-rose-700">{absentCount}</span>
            </div>
             <div className="w-full bg-rose-100 rounded-full h-2">
               <div className="bg-rose-500 h-2 rounded-full" style={{ width: `${(absentCount/filteredStudents.length || 0)*100}%` }}></div>
             </div>

             <div className="mt-8 flex gap-2">
               <button 
                onClick={() => markAll(true)}
                disabled={!!currentDayHoliday}
                className="flex-1 py-2 text-sm font-medium text-emerald-700 bg-emerald-50 hover:bg-emerald-100 rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
               >
                 Mark All Present
               </button>
               <button 
                onClick={() => markAll(false)}
                disabled={!!currentDayHoliday}
                className="flex-1 py-2 text-sm font-medium text-rose-700 bg-rose-50 hover:bg-rose-100 rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
               >
                 Mark All Absent
               </button>
             </div>
          </div>

          {/* Present List */}
          <div className={`bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden transition-all duration-300 ${presentStudentsList.length > 0 ? 'opacity-100' : 'opacity-70'}`}>
            <div className="bg-emerald-50 px-4 py-3 border-b border-emerald-100 flex justify-between items-center">
              <h4 className="text-sm font-bold text-emerald-800 flex items-center gap-2">
                <UserCheck size={16} />
                Present ({presentStudentsList.length})
              </h4>
            </div>
            <div className="p-0 max-h-[200px] overflow-y-auto">
               {presentStudentsList.length === 0 ? (
                 <p className="p-4 text-xs text-slate-400 italic text-center">No students marked present.</p>
               ) : (
                 <ul className="divide-y divide-slate-100">
                   {presentStudentsList.map(s => (
                     <li key={s.id} className="px-4 py-2 text-sm text-slate-700 hover:bg-slate-50 flex justify-between items-center">
                       <span>{s.name}</span>
                       <span className="text-xs text-slate-400 font-mono bg-slate-100 px-1.5 py-0.5 rounded">{s.rollNo}</span>
                     </li>
                   ))}
                 </ul>
               )}
            </div>
          </div>

          {/* Absent List */}
          <div className={`bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden transition-all duration-300 ${absentStudentsList.length > 0 ? 'opacity-100' : 'opacity-70'}`}>
            <div className="bg-rose-50 px-4 py-3 border-b border-rose-100 flex justify-between items-center">
              <h4 className="text-sm font-bold text-rose-800 flex items-center gap-2">
                <UserX size={16} />
                Absent ({absentStudentsList.length})
              </h4>
            </div>
            <div className="p-0 max-h-[200px] overflow-y-auto">
               {absentStudentsList.length === 0 ? (
                 <p className="p-4 text-xs text-slate-400 italic text-center">No students marked absent.</p>
               ) : (
                 <ul className="divide-y divide-slate-100">
                   {absentStudentsList.map(s => (
                     <li key={s.id} className="px-4 py-2 text-sm text-slate-700 hover:bg-slate-50 flex justify-between items-center">
                       <span>{s.name}</span>
                       <span className="text-xs text-slate-400 font-mono bg-slate-100 px-1.5 py-0.5 rounded">{s.rollNo}</span>
                     </li>
                   ))}
                 </ul>
               )}
            </div>
          </div>
        </div>

        {/* List Card */}
        <div className="lg:col-span-2 bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden h-fit relative">
          {currentDayHoliday && (
            <div className="absolute inset-0 bg-white/60 z-10 flex flex-col items-center justify-center backdrop-blur-sm">
               <div className="bg-rose-50 border border-rose-200 p-6 rounded-2xl text-center max-w-sm mx-auto shadow-lg">
                  <CalendarOff size={48} className="text-rose-500 mx-auto mb-4" />
                  <h3 className="text-xl font-bold text-rose-800 mb-2">It's a Holiday!</h3>
                  <p className="text-rose-600 font-medium text-lg mb-1">{currentDayHoliday.name}</p>
                  <p className="text-rose-500 text-sm">Attendance marking is disabled for today.</p>
               </div>
            </div>
          )}
          
          {filteredStudents.length === 0 ? (
             <div className="p-12 text-center text-slate-500">
               Select a class with students to track attendance.
             </div>
          ) : (
          <div className="overflow-x-auto">
             <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-slate-700 font-semibold border-b border-slate-200">
                <tr>
                  <th className="px-6 py-4">Student</th>
                  <th className="px-6 py-4 text-center">Status</th>
                  <th className="px-6 py-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredStudents.map((student) => {
                  const status = getStatus(student.id);
                  return (
                    <tr key={student.id} className="hover:bg-slate-50 transition-colors">
                      <td className="px-6 py-4">
                        <div className="font-medium text-slate-900">{student.name}</div>
                        <div className="text-xs text-slate-400">Roll: {student.rollNo}</div>
                      </td>
                      <td className="px-6 py-4 text-center">
                         {status === true && <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-emerald-100 text-emerald-800">Present</span>}
                         {status === false && <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-rose-100 text-rose-800">Absent</span>}
                         {status === undefined && <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-slate-100 text-slate-600">Not Marked</span>}
                      </td>
                      <td className="px-6 py-4 text-right">
                        <div className="flex justify-end gap-2">
                           <button 
                             onClick={() => setAttendance(prev => {
                                // Explicitly set to Present
                                const clean = prev.filter(r => !(r.studentId === student.id && r.date === selectedDate));
                                return [...clean, { id: crypto.randomUUID(), studentId: student.id, date: selectedDate, present: true }];
                             })}
                             disabled={!!currentDayHoliday}
                             className={`p-2 rounded-lg transition-all ${status === true ? 'bg-emerald-600 text-white shadow-md' : 'bg-slate-100 text-slate-400 hover:bg-emerald-50 hover:text-emerald-600'}`}
                           >
                             <Check size={18} />
                           </button>
                           <button 
                             onClick={() => setAttendance(prev => {
                                // Explicitly set to Absent
                                const clean = prev.filter(r => !(r.studentId === student.id && r.date === selectedDate));
                                return [...clean, { id: crypto.randomUUID(), studentId: student.id, date: selectedDate, present: false }];
                             })}
                             disabled={!!currentDayHoliday}
                             className={`p-2 rounded-lg transition-all ${status === false ? 'bg-rose-600 text-white shadow-md' : 'bg-slate-100 text-slate-400 hover:bg-rose-50 hover:text-rose-600'}`}
                           >
                             <X size={18} />
                           </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          )}
        </div>
      </div>

      {/* Reports Modal */}
      {isReportsOpen && (
        <div className="fixed inset-0 bg-slate-900/20 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl shadow-xl max-w-4xl w-full p-6 animate-in fade-in zoom-in duration-200 overflow-y-auto max-h-[90vh]">
            <div className="flex items-center justify-between mb-6">
               <h3 className="text-lg font-bold text-slate-800">Attendance Reports</h3>
               <button 
                 onClick={() => setIsReportsOpen(false)}
                 className="p-2 hover:bg-slate-100 rounded-full transition-colors"
               >
                 <X size={20} className="text-slate-500" />
               </button>
            </div>

            {/* Tabs */}
            <div className="flex border-b border-slate-200 mb-6">
               <button 
                 onClick={() => setReportType('daily')}
                 className={`px-4 py-2 text-sm font-medium border-b-2 transition-colors ${reportType === 'daily' ? 'border-indigo-600 text-indigo-600' : 'border-transparent text-slate-500 hover:text-slate-700'}`}
               >
                 Daily Summary
               </button>
               <button 
                 onClick={() => setReportType('monthly')}
                 className={`px-4 py-2 text-sm font-medium border-b-2 transition-colors ${reportType === 'monthly' ? 'border-indigo-600 text-indigo-600' : 'border-transparent text-slate-500 hover:text-slate-700'}`}
               >
                 Monthly Summary
               </button>
            </div>
            
            {reportType === 'daily' && (
              <div className="overflow-x-auto">
                <div className="mb-4 text-sm text-slate-500">
                   Report for Date: <strong>{selectedDate}</strong>
                </div>
                <table className="w-full text-left text-sm">
                  <thead className="bg-slate-50 text-slate-600 font-semibold border-b border-slate-200">
                     <tr>
                       <th className="px-4 py-3">Class</th>
                       <th className="px-4 py-3 text-center">Total Students</th>
                       <th className="px-4 py-3 text-center text-emerald-600">Present</th>
                       <th className="px-4 py-3 text-center text-rose-600">Absent</th>
                       <th className="px-4 py-3 text-center">Not Marked</th>
                       <th className="px-4 py-3 text-center">Percentage</th>
                     </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {CLASSES.map((cls) => {
                       const stats = getClassStats(cls.value);
                       const notMarked = stats.total - stats.present - stats.absent;
                       const percentage = stats.total > 0 ? ((stats.present / stats.total) * 100).toFixed(1) : '0.0';
                       
                       return (
                          <tr key={cls.value} className="hover:bg-slate-50">
                             <td className="px-4 py-3 font-medium">{cls.label}</td>
                             <td className="px-4 py-3 text-center font-medium">{stats.total}</td>
                             <td className="px-4 py-3 text-center text-emerald-700 bg-emerald-50">{stats.present}</td>
                             <td className="px-4 py-3 text-center text-rose-700 bg-rose-50">{stats.absent}</td>
                             <td className="px-4 py-3 text-center text-slate-500">{notMarked}</td>
                             <td className="px-4 py-3 text-center font-bold">{percentage}%</td>
                          </tr>
                       );
                    })}
                    <tr className="bg-slate-100 font-bold border-t-2 border-slate-300">
                       <td className="px-4 py-3">TOTAL</td>
                       <td className="px-4 py-3 text-center">{CLASSES.reduce((acc, curr) => acc + getClassStats(curr.value).total, 0)}</td>
                       <td className="px-4 py-3 text-center text-emerald-800">{CLASSES.reduce((acc, curr) => acc + getClassStats(curr.value).present, 0)}</td>
                       <td className="px-4 py-3 text-center text-rose-800">{CLASSES.reduce((acc, curr) => acc + getClassStats(curr.value).absent, 0)}</td>
                       <td className="px-4 py-3 text-center">-</td>
                       <td className="px-4 py-3 text-center">-</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            )}

            {reportType === 'monthly' && (
              <div>
                 <div className="flex items-center gap-4 mb-4">
                    <label className="text-sm font-medium text-slate-700">Select Month:</label>
                    <input 
                      type="month" 
                      value={reportMonth}
                      onChange={(e) => setReportMonth(e.target.value)}
                      className="px-3 py-2 bg-white border border-slate-300 rounded-lg text-sm"
                    />
                    <span className="text-xs text-slate-500 italic ml-2">Calculates: Total Days - (Sundays + Holidays) = Working Days</span>
                 </div>

                 {filteredStudents.length === 0 ? (
                    <div className="text-center py-8 text-slate-500 border border-dashed border-slate-200 rounded-lg">
                       No students in {selectedClass}.
                    </div>
                 ) : (
                    <div className="overflow-x-auto">
                       <table className="w-full text-left text-sm">
                          <thead className="bg-slate-50 text-slate-600 font-semibold border-b border-slate-200">
                             <tr>
                                <th className="px-4 py-3">Roll No</th>
                                <th className="px-4 py-3">Name</th>
                                <th className="px-4 py-3 text-center">Working Days</th>
                                <th className="px-4 py-3 text-center">Present</th>
                                <th className="px-4 py-3 text-center">Attendance %</th>
                             </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100">
                             {filteredStudents.map(student => {
                                const stats = getMonthlyStats(student);
                                return (
                                   <tr key={student.id} className="hover:bg-slate-50">
                                      <td className="px-4 py-3 font-mono text-slate-500">{student.rollNo}</td>
                                      <td className="px-4 py-3 font-medium text-slate-900">{student.name}</td>
                                      <td className="px-4 py-3 text-center text-slate-600">{stats.workingDays}</td>
                                      <td className="px-4 py-3 text-center font-bold text-emerald-700">{stats.presentDays}</td>
                                      <td className="px-4 py-3 text-center">
                                         <span className={`px-2 py-1 rounded text-xs font-bold ${
                                            Number(stats.percentage) < 75 ? 'bg-rose-100 text-rose-700' : 'bg-emerald-100 text-emerald-700'
                                         }`}>
                                            {stats.percentage}%
                                         </span>
                                      </td>
                                   </tr>
                                );
                             })}
                          </tbody>
                       </table>
                    </div>
                 )}
              </div>
            )}

            <div className="mt-6 flex justify-end">
              <button 
                onClick={() => setIsReportsOpen(false)}
                className="px-4 py-2 bg-slate-100 text-slate-700 rounded-lg hover:bg-slate-200 font-medium"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Holiday Manager Modal */}
      {isHolidayModalOpen && (
        <div className="fixed inset-0 bg-slate-900/20 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl shadow-xl max-w-md w-full p-6 animate-in fade-in zoom-in duration-200">
             <div className="flex items-center justify-between mb-4">
               <h3 className="text-lg font-bold text-slate-800">Manage Holidays</h3>
               <button onClick={() => setIsHolidayModalOpen(false)} className="text-slate-400 hover:text-slate-600">
                 <X size={20} />
               </button>
             </div>
             
             <div className="flex flex-col gap-3 mb-6 bg-white p-4 rounded-lg border border-slate-100">
                <input
                  type="text"
                  value={newHolidayName}
                  onChange={(e) => setNewHolidayName(e.target.value)}
                  placeholder="Holiday Name (e.g. Diwali)"
                  className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 outline-none text-sm"
                />
                <div className="flex gap-2">
                   <input
                     type="date"
                     value={newHolidayDate}
                     onChange={(e) => setNewHolidayDate(e.target.value)}
                     className="flex-1 px-3 py-2 bg-white border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 outline-none text-sm"
                   />
                   <button 
                     onClick={handleAddHoliday}
                     disabled={!newHolidayName || !newHolidayDate}
                     className="bg-indigo-600 text-white px-4 py-2 rounded-lg hover:bg-indigo-700 disabled:opacity-50 font-medium text-sm flex items-center gap-1"
                   >
                     <Plus size={16} /> Add
                   </button>
                </div>
             </div>

             <div className="space-y-2 max-h-[300px] overflow-y-auto">
               {holidays.length === 0 && (
                 <div className="text-center text-slate-400 py-4 italic">No holidays added yet.</div>
               )}
               {holidays
                 .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime())
                 .map(h => (
                 <div key={h.id} className="flex items-center justify-between p-3 bg-white border border-slate-200 rounded-lg shadow-sm">
                    <div>
                       <div className="font-medium text-slate-800">{h.name}</div>
                       <div className="text-xs text-slate-500">{h.date}</div>
                    </div>
                    <button 
                      onClick={() => handleDeleteHoliday(h.id)}
                      className="text-slate-400 hover:text-red-600 p-1.5 rounded hover:bg-red-50 transition-colors"
                    >
                      <Trash2 size={16} />
                    </button>
                 </div>
               ))}
             </div>
             
             <div className="mt-6 flex justify-end">
                <button 
                  onClick={() => setIsHolidayModalOpen(false)}
                  className="px-4 py-2 bg-slate-100 text-slate-700 rounded-lg hover:bg-slate-200"
                >
                  Done
                </button>
             </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default AttendanceTracker;