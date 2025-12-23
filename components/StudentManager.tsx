import React, { useState, useMemo } from 'react';
import { Student, CLASSES, CustomFieldDefinition } from '../types';
import { Plus, Trash2, Edit2, User, Phone, FileDown, Search, Settings, X, ArrowUpDown, ArrowUp, ArrowDown } from 'lucide-react';

interface StudentManagerProps {
  students: Student[];
  setStudents: React.Dispatch<React.SetStateAction<Student[]>>;
  selectedClass: string;
  setSelectedClass: (cls: string) => void;
  customFieldDefs: CustomFieldDefinition[];
  setCustomFieldDefs: React.Dispatch<React.SetStateAction<CustomFieldDefinition[]>>;
}

const StudentManager: React.FC<StudentManagerProps> = ({ 
  students, 
  setStudents, 
  selectedClass, 
  setSelectedClass,
  customFieldDefs,
  setCustomFieldDefs
}) => {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isFieldManagerOpen, setIsFieldManagerOpen] = useState(false);
  const [editingStudent, setEditingStudent] = useState<Student | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [sortConfig, setSortConfig] = useState<{ key: keyof Student; direction: 'asc' | 'desc' } | null>(null);
  
  // Field Manager State
  const [newFieldName, setNewFieldName] = useState('');

  // Form State
  const [name, setName] = useState('');
  const [rollNo, setRollNo] = useState('');
  const [dob, setDob] = useState('');
  const [placeOfBirth, setPlaceOfBirth] = useState('');
  const [phone, setPhone] = useState('');
  const [alternatePhone, setAlternatePhone] = useState('');
  const [address, setAddress] = useState('');
  const [customValues, setCustomValues] = useState<Record<string, string>>({});

  const filteredStudents = useMemo(() => {
    return students.filter(s => {
      const matchesClass = s.className === selectedClass;
      const q = searchQuery.toLowerCase();
      const matchesSearch = s.name.toLowerCase().includes(q) || s.rollNo.toLowerCase().includes(q);
      return matchesClass && matchesSearch;
    });
  }, [students, selectedClass, searchQuery]);

  const sortedStudents = useMemo(() => {
    let sortableItems = [...filteredStudents];
    if (sortConfig !== null) {
      sortableItems.sort((a, b) => {
        let aValue = a[sortConfig.key];
        let bValue = b[sortConfig.key];

        // Handle numeric roll numbers
        if (sortConfig.key === 'rollNo') {
            const aNum = parseInt(aValue as string);
            const bNum = parseInt(bValue as string);
            // Check if both are valid numbers
            if (!isNaN(aNum) && !isNaN(bNum)) {
                return sortConfig.direction === 'asc' ? aNum - bNum : bNum - aNum;
            }
        }
        
        // Handle undefined values
        if (aValue === undefined) aValue = '';
        if (bValue === undefined) bValue = '';
        
        // String comparison
        if (aValue < bValue) {
          return sortConfig.direction === 'asc' ? -1 : 1;
        }
        if (aValue > bValue) {
          return sortConfig.direction === 'asc' ? 1 : -1;
        }
        return 0;
      });
    }
    return sortableItems;
  }, [filteredStudents, sortConfig]);

  const requestSort = (key: keyof Student) => {
    let direction: 'asc' | 'desc' = 'asc';
    if (sortConfig && sortConfig.key === key && sortConfig.direction === 'asc') {
      direction = 'desc';
    }
    setSortConfig({ key, direction });
  };

  const handleOpenModal = (student?: Student) => {
    if (student) {
      setEditingStudent(student);
      setName(student.name);
      setRollNo(student.rollNo);
      setDob(student.dob || '');
      setPlaceOfBirth(student.placeOfBirth || '');
      setPhone(student.phone || '');
      setAlternatePhone(student.alternatePhone || '');
      setAddress(student.address || '');
      setCustomValues(student.customFields || {});
    } else {
      setEditingStudent(null);
      setName('');
      setRollNo('');
      setDob('');
      setPlaceOfBirth('');
      setPhone('');
      setAlternatePhone('');
      setAddress('');
      setCustomValues({});
    }
    setIsModalOpen(true);
  };

  const handleSave = () => {
    if (!name || !rollNo) return;

    if (editingStudent) {
      setStudents(prev => prev.map(s => s.id === editingStudent.id ? { 
        ...s, name, rollNo, dob, placeOfBirth, phone, alternatePhone, address, customFields: customValues
      } : s));
    } else {
      const newStudent: Student = {
        id: crypto.randomUUID(),
        name,
        rollNo,
        className: selectedClass,
        dob,
        placeOfBirth,
        phone,
        alternatePhone,
        address,
        customFields: customValues
      };
      setStudents(prev => [...prev, newStudent]);
    }
    setIsModalOpen(false);
  };

  const handleDelete = (id: string) => {
    if (window.confirm('Are you sure you want to delete this student?')) {
      setStudents(prev => prev.filter(s => s.id !== id));
    }
  };

  const handleAddField = () => {
    if (!newFieldName.trim()) return;
    setCustomFieldDefs(prev => [...prev, { id: crypto.randomUUID(), label: newFieldName.trim() }]);
    setNewFieldName('');
  };

  const handleDeleteField = (id: string) => {
    if (window.confirm('Delete this field? Student data for this field will be hidden (but preserved until manually cleared).')) {
      setCustomFieldDefs(prev => prev.filter(f => f.id !== id));
    }
  };

  const handleExport = () => {
    if (filteredStudents.length === 0) {
      alert("No students to export.");
      return;
    }
    const headers = [
      'Name', 'Roll No', 'Class', 'DOB', 'Place of Birth', 'Phone', 'Alt Phone', 'Address',
      ...customFieldDefs.map(f => f.label)
    ];
    
    const csvContent = [
      headers.join(','),
      ...filteredStudents.map(s => [
        `"${s.name}"`,
        `"${s.rollNo}"`,
        `"${s.className}"`,
        `"${s.dob || ''}"`,
        `"${s.placeOfBirth || ''}"`,
        `"${s.phone || ''}"`,
        `"${s.alternatePhone || ''}"`,
        `"${s.address || ''}"`,
        ...customFieldDefs.map(f => `"${s.customFields?.[f.id] || ''}"`)
      ].join(','))
    ].join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = `${selectedClass.replace(/\s/g, '_')}_Students.csv`;
    link.click();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4 bg-white p-4 rounded-xl shadow-sm border border-slate-200">
        <div>
          <h2 className="text-xl font-bold text-slate-800">Student Management</h2>
          <p className="text-sm text-slate-500">Manage your class roster</p>
        </div>
        
        <div className="flex flex-col sm:flex-row gap-3">
          {/* Search & Filter Group */}
          <div className="flex flex-1 sm:flex-none gap-2">
            <div className="relative flex-1 sm:w-64">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={16} />
              <input 
                type="text" 
                placeholder="Search name or roll no..." 
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-9 pr-3 py-2 bg-white border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>
            
            <select
              value={selectedClass}
              onChange={(e) => setSelectedClass(e.target.value)}
              className="px-3 py-2 bg-white border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
            >
              {CLASSES.map(c => <option key={c.value} value={c.value}>{c.label}</option>)}
            </select>
          </div>

          {/* Action Buttons */}
          <div className="flex gap-2">
            <button
              onClick={handleExport}
              className="flex items-center gap-2 bg-white text-slate-700 px-3 py-2 rounded-lg hover:bg-slate-50 transition-colors text-sm font-medium border border-slate-300"
              title="Export to Excel"
            >
              <FileDown size={16} />
              <span className="hidden lg:inline">Export</span>
            </button>
            <button
              onClick={() => setIsFieldManagerOpen(true)}
              className="flex items-center gap-2 bg-white text-slate-700 px-3 py-2 rounded-lg hover:bg-slate-50 transition-colors text-sm font-medium border border-slate-300"
              title="Manage Custom Fields"
            >
              <Settings size={16} />
              <span className="hidden lg:inline">Fields</span>
            </button>
            <button
              onClick={() => handleOpenModal()}
              className="flex items-center gap-2 bg-indigo-600 text-white px-4 py-2 rounded-lg hover:bg-indigo-700 transition-colors text-sm font-medium whitespace-nowrap"
            >
              <Plus size={16} />
              Add Student
            </button>
          </div>
        </div>
      </div>

      <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
        {filteredStudents.length === 0 ? (
          <div className="p-8 text-center text-slate-500">
            <User size={48} className="mx-auto mb-3 opacity-20" />
            <p>
              {searchQuery 
                ? `No students found matching "${searchQuery}" in ${selectedClass}.`
                : `No students found in ${selectedClass}. Add one to get started.`
              }
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-slate-700 font-semibold border-b border-slate-200">
                <tr>
                  <th 
                    className="px-4 py-4 cursor-pointer hover:bg-slate-100 transition-colors group"
                    onClick={() => requestSort('rollNo')}
                  >
                    <div className="flex items-center gap-1">
                      Roll No
                      <span className="text-slate-400 group-hover:text-indigo-600">
                        {sortConfig?.key === 'rollNo' ? (
                          sortConfig.direction === 'asc' ? <ArrowUp size={14} /> : <ArrowDown size={14} />
                        ) : (
                          <ArrowUpDown size={14} className="opacity-0 group-hover:opacity-50" />
                        )}
                      </span>
                    </div>
                  </th>
                  <th 
                    className="px-4 py-4 cursor-pointer hover:bg-slate-100 transition-colors group"
                    onClick={() => requestSort('name')}
                  >
                    <div className="flex items-center gap-1">
                      Name
                      <span className="text-slate-400 group-hover:text-indigo-600">
                        {sortConfig?.key === 'name' ? (
                          sortConfig.direction === 'asc' ? <ArrowUp size={14} /> : <ArrowDown size={14} />
                        ) : (
                          <ArrowUpDown size={14} className="opacity-0 group-hover:opacity-50" />
                        )}
                      </span>
                    </div>
                  </th>
                  <th className="px-4 py-4">Place</th>
                  <th className="px-4 py-4">DOB</th>
                  <th className="px-4 py-4">Phone</th>
                  <th className="px-4 py-4">Address</th>
                  {customFieldDefs.map(field => (
                    <th key={field.id} className="px-4 py-4 whitespace-nowrap">{field.label}</th>
                  ))}
                  <th className="px-4 py-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {sortedStudents.map((student) => (
                  <tr key={student.id} className="hover:bg-slate-50 transition-colors">
                    <td className="px-4 py-4 font-mono text-slate-500">{student.rollNo}</td>
                    <td className="px-4 py-4 font-medium text-slate-900">
                      {student.name}
                      <div className="text-xs text-slate-500 mt-0.5">{student.className}</div>
                    </td>
                    <td className="px-4 py-4 text-slate-600 whitespace-nowrap max-w-[150px] truncate">
                       {student.placeOfBirth || '-'}
                    </td>
                    <td className="px-4 py-4 text-slate-600 whitespace-nowrap">
                       {student.dob || '-'}
                    </td>
                    <td className="px-4 py-4 text-slate-600 whitespace-nowrap">
                       {student.phone || '-'}
                    </td>
                    <td className="px-4 py-4 text-slate-600 max-w-xs truncate" title={student.address}>
                       {student.address || '-'}
                    </td>
                    {customFieldDefs.map(field => (
                      <td key={field.id} className="px-4 py-4 text-slate-600 whitespace-nowrap max-w-[150px] truncate">
                        {student.customFields?.[field.id] || '-'}
                      </td>
                    ))}
                    <td className="px-4 py-4 text-right">
                      <div className="flex items-center justify-end gap-2">
                        <button 
                          onClick={() => handleOpenModal(student)}
                          className="p-1.5 text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 rounded-md transition-colors"
                        >
                          <Edit2 size={16} />
                        </button>
                        <button 
                          onClick={() => handleDelete(student.id)}
                          className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-md transition-colors"
                        >
                          <Trash2 size={16} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Student Add/Edit Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 bg-slate-900/20 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl shadow-xl max-w-md w-full p-6 animate-in fade-in zoom-in duration-200 overflow-y-auto max-h-[90vh]">
            <h3 className="text-lg font-bold mb-4">{editingStudent ? 'Edit Student' : 'Add New Student'}</h3>
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">Full Name</label>
                  <input
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 outline-none"
                    placeholder="e.g. John Doe"
                    autoFocus
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">Roll Number</label>
                  <input
                    type="text"
                    value={rollNo}
                    onChange={(e) => setRollNo(e.target.value)}
                    className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 outline-none"
                    placeholder="e.g. 101"
                  />
                </div>
              </div>
              
              <div className="grid grid-cols-2 gap-4">
                 <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">Date of Birth</label>
                  <input
                    type="date"
                    value={dob}
                    onChange={(e) => setDob(e.target.value)}
                    className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 outline-none"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">Place of Birth</label>
                  <input
                    type="text"
                    value={placeOfBirth}
                    onChange={(e) => setPlaceOfBirth(e.target.value)}
                    className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 outline-none"
                    placeholder="e.g. Mumbai"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">Phone No</label>
                  <input
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 outline-none"
                    placeholder="e.g. 9876543210"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">Alternate Phone</label>
                  <input
                    type="tel"
                    value={alternatePhone}
                    onChange={(e) => setAlternatePhone(e.target.value)}
                    className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 outline-none"
                    placeholder="Optional"
                  />
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Address</label>
                <textarea
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 outline-none"
                  placeholder="e.g. 123 Main St, City"
                  rows={3}
                />
              </div>
              
              {/* Custom Fields Section */}
              {customFieldDefs.length > 0 && (
                <div className="border-t border-slate-200 pt-4">
                   <h4 className="text-sm font-bold text-slate-800 mb-3">Additional Details</h4>
                   <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      {customFieldDefs.map((field) => (
                        <div key={field.id}>
                          <label className="block text-sm font-medium text-slate-700 mb-1">{field.label}</label>
                          <input
                            type="text"
                            value={customValues[field.id] || ''}
                            onChange={(e) => setCustomValues(prev => ({ ...prev, [field.id]: e.target.value }))}
                            className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 outline-none"
                          />
                        </div>
                      ))}
                   </div>
                </div>
              )}

            </div>
            <div className="mt-6 flex justify-end gap-3">
              <button 
                onClick={() => setIsModalOpen(false)}
                className="px-4 py-2 text-slate-600 hover:bg-slate-100 rounded-lg"
              >
                Cancel
              </button>
              <button 
                onClick={handleSave}
                disabled={!name || !rollNo}
                className="px-4 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 disabled:opacity-50"
              >
                Save
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Field Manager Modal */}
      {isFieldManagerOpen && (
        <div className="fixed inset-0 bg-slate-900/20 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl shadow-xl max-w-md w-full p-6 animate-in fade-in zoom-in duration-200">
             <div className="flex items-center justify-between mb-4">
               <h3 className="text-lg font-bold">Manage Custom Fields</h3>
               <button onClick={() => setIsFieldManagerOpen(false)} className="text-slate-400 hover:text-slate-600">
                 <X size={20} />
               </button>
             </div>
             
             <p className="text-sm text-slate-500 mb-4">
               Add custom fields like "Mother's Name" or "Bank Details" to your student profiles.
             </p>

             <div className="flex gap-2 mb-6">
                <input
                  type="text"
                  value={newFieldName}
                  onChange={(e) => setNewFieldName(e.target.value)}
                  placeholder="Field Name (e.g. Mother's Name)"
                  className="flex-1 px-3 py-2 bg-white border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 outline-none"
                  onKeyDown={(e) => e.key === 'Enter' && handleAddField()}
                />
                <button 
                  onClick={handleAddField}
                  disabled={!newFieldName.trim()}
                  className="bg-indigo-600 text-white px-4 py-2 rounded-lg hover:bg-indigo-700 disabled:opacity-50 font-medium"
                >
                  Add
                </button>
             </div>

             <div className="space-y-2 max-h-[300px] overflow-y-auto">
               {customFieldDefs.length === 0 && (
                 <div className="text-center text-slate-400 py-4 italic">No custom fields added yet.</div>
               )}
               {customFieldDefs.map(field => (
                 <div key={field.id} className="flex items-center justify-between p-3 bg-white border border-slate-200 rounded-lg">
                    <span className="font-medium text-slate-700">{field.label}</span>
                    <button 
                      onClick={() => handleDeleteField(field.id)}
                      className="text-slate-400 hover:text-red-600 p-1 rounded hover:bg-red-50 transition-colors"
                    >
                      <Trash2 size={16} />
                    </button>
                 </div>
               ))}
             </div>
             
             <div className="mt-6 flex justify-end">
                <button 
                  onClick={() => setIsFieldManagerOpen(false)}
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

export default StudentManager;