import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { ApiError } from '../../../shared/api/client'
import { FailureNotice, SuccessNotice } from '../../../shared/components/success-notice'
import { useSetPageHeader } from '../../../app/page-header'
import { SharingFields } from '../../../shared/components/SharingFields'
import { DataTableHead, TablePager, TableToolbar, useDataTable, type TableColumnSpec } from '../../../shared/components/table-page'
import { statTones, SummaryRow } from '../../../shared/components/stat-card'
import { sharingLabels, type InstitutionOption } from '../../../shared/institutions'
import {
  createRoom,
  deleteRoom,
  getRoom,
  getRoomSchedule,
  getRooms,
  roomTypes,
  updateRoom,
  type DepartmentOption,
  type RoomDraft,
  type RoomPermissions,
  type RoomRecord,
  type RoomSchedule,
  type RoomType,
} from '../api'

const emptyPermissions: RoomPermissions = { add: false, change: false, delete: false }
const roomColumns: TableColumnSpec[] = [
  { key: 'room_number', label: 'Room no' },
  { key: 'room_type', label: 'Type' },
  { key: 'capacity', label: 'Capacity', className: 'hidden sm:table-cell' },
  { key: 'department_name', label: 'Department', className: 'hidden md:table-cell' },
]
const institutionColumn: TableColumnSpec = { key: 'institution_name', label: 'Institution', className: 'hidden lg:table-cell' }

function roomValue(room: RoomRecord, key: string) {
  if (key === 'department_name') return room.department_name || 'Shared'
  if (key === 'institution_name') return room.institution_short_name || room.institution_name
  return room[key as keyof RoomRecord]
}

function emptyDraft(institutionId: number | null): RoomDraft {
  return { room_number: '', room_type: 'Classroom', capacity: 1, department_id: null, institution_id: institutionId, sharing: 'private', shared_with: [] }
}

function typeBadge(roomType: string) {
  if (roomType === 'Laboratory') return 'border-purple-100 bg-purple-50 text-purple-700'
  if (roomType === 'Conference') return 'border-orange-100 bg-orange-50 text-orange-700'
  if (roomType === 'Auditorium') return 'border-green-100 bg-green-50 text-green-700'
  return 'border-green-100 bg-green-50 text-green-700'
}

function messageFrom(error: unknown) {
  if (error instanceof ApiError) return error.message
  return 'The request could not be completed.'
}

export function RoomsPage() {
  const setPageHeader = useSetPageHeader()
  const [rooms, setRooms] = useState<RoomRecord[]>([])
  const [departments, setDepartments] = useState<DepartmentOption[]>([])
  const [institutions, setInstitutions] = useState<InstitutionOption[]>([])
  const [institutionId, setInstitutionId] = useState<number | null>(null)
  const [permissions, setPermissions] = useState<RoomPermissions>(emptyPermissions)
  const [typeFilter, setTypeFilter] = useState('')
  const [departmentFilter, setDepartmentFilter] = useState('')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [loading, setLoading] = useState(true)
  const [editor, setEditor] = useState<{ id: number | null; draft: RoomDraft } | null>(null)
  const [schedule, setSchedule] = useState<RoomSchedule | null>(null)
  const [saving, setSaving] = useState(false)

  async function load() {
    const data = await getRooms()
    setRooms(data.rooms)
    setDepartments(data.departments)
    setInstitutions(data.institutions)
    setInstitutionId(data.institution_id)
    setPermissions(data.permissions)
  }
  const multiInstitution = institutions.length > 1
  const columns = useMemo(() => (multiInstitution ? [...roomColumns, institutionColumn] : roomColumns), [multiInstitution])

  useEffect(() => {
    setPageHeader('Room Configuration')
  }, [setPageHeader])

  useEffect(() => {
    void load()
      .catch((reason: unknown) => setError(messageFrom(reason)))
      .finally(() => setLoading(false))
  }, [])

  const rows = useMemo(() => rooms.filter((room) => {
    const departmentName = room.department_name || 'Shared'
    const matchesType = !typeFilter || room.room_type === typeFilter
    const matchesDepartment = !departmentFilter || (departmentFilter === 'Shared' ? !room.department_name : departmentName === departmentFilter)
    return matchesType && matchesDepartment
  }), [departmentFilter, rooms, typeFilter])
  const table = useDataTable(rows, columns, roomValue)

  async function openEdit(roomId: number) {
    setError('')
    try {
      const room = await getRoom(roomId)
      setEditor({
        id: room.id,
        draft: {
          room_number: room.room_number,
          room_type: (room.room_type || 'Classroom') as RoomType,
          capacity: room.capacity,
          department_id: room.department_id,
          institution_id: room.institution_id,
          sharing: room.sharing,
          shared_with: room.shared_with,
        },
      })
    } catch (reason) {
      setError(messageFrom(reason))
    }
  }

  async function openSchedule(roomId: number) {
    setError('')
    try {
      setSchedule(await getRoomSchedule(roomId))
    } catch (reason) {
      setError(messageFrom(reason))
    }
  }

  async function onSave(event: FormEvent) {
    event.preventDefault()
    if (!editor) return
    setSaving(true)
    setError('')
    setNotice('')
    try {
      if (editor.id) await updateRoom(editor.id, editor.draft)
      else await createRoom(editor.draft)
      setEditor(null)
      setNotice(editor.id ? 'Room updated.' : 'Room added.')
      await load()
    } catch (reason) {
      setError(messageFrom(reason))
    } finally {
      setSaving(false)
    }
  }

  async function onDelete(room: RoomRecord) {
    if (!window.confirm(`Delete room ${room.room_number}?`)) return
    setError('')
    setNotice('')
    try {
      await deleteRoom(room.id)
      setNotice('Room deleted.')
      await load()
    } catch (reason) {
      setError(messageFrom(reason))
    }
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-2">
      <section className="rounded-lg border border-gray-200 bg-white shadow-sm">
        <div className="flex flex-col items-start justify-between gap-4 p-4 xl:flex-row xl:items-center">
          <div className="flex w-full items-center justify-between gap-4 xl:w-auto">
            <div>
              <h2 className="text-lg font-bold text-gray-800">Room Inventory</h2>
              <p className="text-xs text-gray-500">Classrooms and labs</p>
            </div>
            {permissions.add ? (
              <button type="button" className="rounded bg-blue-600 px-3 py-1.5 text-sm text-white shadow hover:bg-blue-700 xl:hidden" onClick={() => setEditor({ id: null, draft: emptyDraft(institutionId) })}>
                <i className="fas fa-plus" />
              </button>
            ) : null}
          </div>
          <div className="flex w-full flex-col flex-wrap items-end gap-2 md:flex-row md:items-center xl:w-auto">
            <select value={typeFilter} onChange={(event) => setTypeFilter(event.target.value)} className="w-full rounded border border-gray-300 bg-gray-50 px-3 py-1.5 text-xs focus:ring-1 focus:ring-blue-500 md:w-32">
              <option value="">All Types</option>
              {roomTypes.map((type) => <option key={type} value={type}>{type}</option>)}
            </select>
            <select value={departmentFilter} onChange={(event) => setDepartmentFilter(event.target.value)} className="w-full rounded border border-gray-300 bg-gray-50 px-3 py-1.5 text-xs focus:ring-1 focus:ring-blue-500 md:w-40">
              <option value="">All Departments</option>
              <option value="Shared">Shared / General</option>
              {departments.map((department) => <option key={department.id} value={department.name}>{department.name}</option>)}
            </select>
            {permissions.add ? (
              <button type="button" className="hidden items-center rounded bg-blue-600 px-4 py-1.5 text-xs whitespace-nowrap text-white shadow transition-colors hover:bg-blue-700 xl:flex" onClick={() => setEditor({ id: null, draft: emptyDraft(institutionId) })}>
                <i className="fas fa-plus mr-2" /> Add Room
              </button>
            ) : null}
          </div>
        </div>
      </section>

      <FailureNotice message={error} />
      <SuccessNotice message={notice} />
      <SummaryRow items={[
        { label: 'Total', value: rooms.length, tone: statTones.sky, icon: 'fa-door-open' },
        { label: 'Classrooms', value: rooms.filter((room) => room.room_type === 'Classroom').length, tone: statTones.accent, icon: 'fa-chalkboard' },
        { label: 'Labs', value: rooms.filter((room) => room.room_type === 'Laboratory').length, tone: statTones.teal, icon: 'fa-flask' },
      ]} />

      <section className="overflow-hidden rounded-lg border border-gray-200 bg-white shadow-md">
        <TableToolbar search={table.search} onSearch={table.setSearch} filtersOpen={table.filtersOpen} onToggleFilters={() => table.setFiltersOpen((open) => !open)} matched={table.matched} source={table.source} activeCount={table.activeCount} onClear={table.clear} />
        <div className="max-h-[70vh] overflow-auto">
          <table className="min-w-full divide-y divide-gray-200 text-sm">
            <thead className="sticky top-0 z-10 bg-gray-50 shadow-sm">
              <DataTableHead columns={columns} sortKey={table.sortKey} sortDir={table.sortDir} onSort={table.toggleSort} filtersOpen={table.filtersOpen} filters={table.filters} onFilter={table.setFilter} trailing={<th className="px-4 py-2.5 text-right text-[10px] font-bold tracking-wider text-gray-400 uppercase">Actions</th>} />
            </thead>
            <tbody className="divide-y divide-gray-200 bg-white">
              {loading ? (
                <tr><td colSpan={columns.length + 1} className="px-4 py-8 text-center text-sm text-gray-500">Loading rooms…</td></tr>
              ) : rows.length === 0 ? (
                <tr><td colSpan={columns.length + 1} className="px-4 py-8 text-center text-sm text-gray-500">No rooms match these filters.</td></tr>
              ) : table.rows.length === 0 ? (
                <tr><td colSpan={columns.length + 1} className="px-4 py-8 text-center text-sm text-gray-500">No rooms match these filters.</td></tr>
              ) : table.rows.map((room) => (
                <tr key={room.id} className="group transition-colors hover:bg-blue-50">
                  <td className="px-4 py-2">
                    <div className="flex items-center gap-3">
                      <div className="flex h-8 w-8 items-center justify-center rounded border border-gray-200 bg-gray-100 text-xs font-bold text-gray-500">{room.room_number.slice(0, 2)}</div>
                      <div>
                        <div className="font-semibold text-gray-900">{room.room_number}</div>
                        <div className="text-[10px] text-gray-500 md:hidden">{room.department_name || 'Shared'}</div>
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-2">
                    <span className={`inline-flex rounded border px-2 py-0.5 text-[10px] font-bold uppercase ${typeBadge(room.room_type)}`}>{room.room_type || 'Room'}</span>
                  </td>
                  <td className="hidden px-4 py-2 text-xs text-gray-600 sm:table-cell">
                    <i className="fas fa-chair mr-1.5 text-gray-300" />
                    <span className="font-mono font-medium">{room.capacity}</span>
                  </td>
                  <td className="hidden px-4 py-2 text-xs text-gray-600 md:table-cell">
                    {room.department_name || <span className="text-gray-400 italic">Shared / General</span>}
                  </td>
                  {multiInstitution ? (
                    <td className="hidden px-4 py-2 text-xs text-gray-600 lg:table-cell">
                      {room.institution_short_name || room.institution_name}
                      {!room.owned ? <span className="ml-1 rounded border border-amber-100 bg-amber-50 px-1.5 py-0.5 text-[10px] font-bold text-amber-700" title="Owned by another institution and shared with this one">shared in</span> : null}
                      {room.owned && room.sharing !== 'private' ? <span className="ml-1 rounded border border-sky-100 bg-sky-50 px-1.5 py-0.5 text-[10px] font-bold text-sky-700">{sharingLabels[room.sharing]}</span> : null}
                    </td>
                  ) : null}
                  <td className="px-4 py-2 text-right whitespace-nowrap">
                    <div className="flex justify-end gap-2">
                      <button type="button" title="View Schedule" className="rounded p-1.5 text-teal-600 hover:bg-teal-50 hover:text-teal-800" onClick={() => void openSchedule(room.id)}>
                        <i className="fas fa-calendar-alt" />
                      </button>
                      {permissions.change && room.owned ? (
                        <button type="button" title="Edit" className="rounded p-1.5 text-blue-600 hover:bg-blue-50 hover:text-blue-800" onClick={() => void openEdit(room.id)}>
                          <i className="fas fa-edit" />
                        </button>
                      ) : null}
                      {permissions.delete && room.owned ? (
                        <button type="button" title="Delete" className="rounded p-1.5 text-red-600 hover:bg-red-50 hover:text-red-800" onClick={() => void onDelete(room)}>
                          <i className="fas fa-trash-alt" />
                        </button>
                      ) : null}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <TablePager page={table.page} totalPages={table.totalPages} pageSize={table.pageSize} onPage={table.setPage} onPageSize={table.setPageSize} />
      </section>

      {editor ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center backdrop-blur-sm">
          <button type="button" aria-label="Close" className="absolute inset-0 bg-gray-900/60" onClick={() => setEditor(null)} />
          <div className="relative m-4 w-full max-w-lg overflow-hidden rounded-lg bg-white shadow-2xl">
            <div className="flex items-center justify-between bg-blue-600 px-6 py-4">
              <h3 className="flex items-center gap-2 text-lg font-bold text-white"><i className={`fas ${editor.id ? 'fa-edit' : 'fa-plus'}`} /> {editor.id ? 'Edit Room' : 'Add Room'}</h3>
              <button type="button" className="text-xl text-white hover:text-gray-200" onClick={() => setEditor(null)}>&times;</button>
            </div>
            <form className="p-6" onSubmit={(event) => void onSave(event)}>
              <div className="grid grid-cols-2 gap-4">
                <label className="block text-xs font-semibold text-gray-700">
                  Room Number <span className="text-red-500">*</span>
                  <input required value={editor.draft.room_number} onChange={(event) => setEditor({ ...editor, draft: { ...editor.draft, room_number: event.target.value } })} placeholder="e.g. 101" className="mt-1 w-full rounded border border-gray-300 px-3 py-2 text-sm focus:ring-1 focus:ring-blue-500" />
                </label>
                <label className="block text-xs font-semibold text-gray-700">
                  Capacity <span className="text-red-500">*</span>
                  <input required type="number" min={1} max={10000} value={editor.draft.capacity} onChange={(event) => setEditor({ ...editor, draft: { ...editor.draft, capacity: Number(event.target.value) } })} className="mt-1 w-full rounded border border-gray-300 px-3 py-2 text-sm focus:ring-1 focus:ring-blue-500" />
                </label>
                <label className="col-span-2 block text-xs font-semibold text-gray-700">
                  Room Type <span className="text-red-500">*</span>
                  <select required value={editor.draft.room_type} onChange={(event) => setEditor({ ...editor, draft: { ...editor.draft, room_type: event.target.value as RoomType } })} className="mt-1 w-full rounded border border-gray-300 px-3 py-2 text-sm focus:ring-1 focus:ring-blue-500">
                    {roomTypes.map((type) => <option key={type} value={type}>{type === 'Conference' ? 'Conference Room' : type}</option>)}
                  </select>
                </label>
                {multiInstitution ? (
                  <label className="col-span-2 block text-xs font-semibold text-gray-700">
                    Institution <span className="text-red-500">*</span>
                    <select
                      required
                      value={editor.draft.institution_id ?? ''}
                      onChange={(event) => setEditor({ ...editor, draft: { ...editor.draft, institution_id: event.target.value ? Number(event.target.value) : null, department_id: null } })}
                      className="mt-1 w-full rounded border border-gray-300 px-3 py-2 text-sm focus:ring-1 focus:ring-blue-500"
                    >
                      <option value="">-- Choose the owning institution --</option>
                      {institutions.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
                    </select>
                  </label>
                ) : null}
                <label className="col-span-2 block text-xs font-semibold text-gray-700">
                  Department
                  <select value={editor.draft.department_id ?? ''} onChange={(event) => setEditor({ ...editor, draft: { ...editor.draft, department_id: event.target.value ? Number(event.target.value) : null } })} className="mt-1 w-full rounded border border-gray-300 px-3 py-2 text-sm focus:ring-1 focus:ring-blue-500">
                    <option value="">-- Shared / General Resource --</option>
                    {departments
                      .filter((department) => !multiInstitution || !editor.draft.institution_id || !department.institution_id || department.institution_id === editor.draft.institution_id)
                      .map((department) => <option key={department.id} value={department.id}>{department.name}</option>)}
                  </select>
                  <p className="mt-1 text-[10px] text-gray-500">Blank means shared</p>
                </label>
                <div className="col-span-2">
                  <SharingFields
                    institutions={institutions}
                    ownerId={editor.draft.institution_id ?? null}
                    sharing={editor.draft.sharing ?? 'private'}
                    sharedWith={editor.draft.shared_with ?? []}
                    noun="room"
                    onChange={(next) => setEditor({ ...editor, draft: { ...editor.draft, sharing: next.sharing, shared_with: next.sharedWith } })}
                  />
                </div>
              </div>
              <div className="mt-6 flex justify-end gap-3 border-t border-gray-100 pt-4">
                <button type="button" className="rounded-md bg-gray-100 px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-200" onClick={() => setEditor(null)}>Cancel</button>
                <button type="submit" disabled={saving} className="rounded-md bg-blue-600 px-6 py-2 text-sm font-medium text-white shadow hover:bg-blue-700 disabled:opacity-60">{saving ? 'Saving…' : 'Save Room'}</button>
              </div>
            </form>
          </div>
        </div>
      ) : null}

      {schedule ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center backdrop-blur-sm">
          <button type="button" aria-label="Close schedule" className="absolute inset-0 bg-gray-900/60" onClick={() => setSchedule(null)} />
          <div className="relative m-4 flex max-h-[80vh] w-full max-w-2xl flex-col overflow-hidden rounded-lg bg-white shadow-2xl">
            <div className="flex items-center justify-between bg-teal-600 px-6 py-3">
              <h3 className="flex items-center gap-2 font-bold text-white"><i className="far fa-clock" /> Weekly Schedule · {schedule.room_number}</h3>
              <button type="button" className="text-xl text-white hover:text-gray-200" onClick={() => setSchedule(null)}>&times;</button>
            </div>
            <div className="flex-1 overflow-y-auto bg-gray-50">
              {schedule.schedule.length === 0 ? <p className="p-6 text-sm text-gray-500">No classes assigned</p> : (
                <table className="min-w-full text-sm">
                  <thead className="bg-white text-left text-xs font-bold tracking-wider text-gray-500 uppercase">
                    <tr>
                      {['Day', 'Time', 'Subject', 'Class', 'Faculty'].map((heading) => <th key={heading} className="px-4 py-3">{heading}</th>)}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-200 bg-white">
                    {schedule.schedule.map((entry, index) => (
                      <tr key={`${entry.day}-${entry.start_time}-${index}`}>
                        <td className="px-4 py-2">{entry.day}</td>
                        <td className="px-4 py-2 whitespace-nowrap">{entry.start_time} – {entry.end_time}</td>
                        <td className="px-4 py-2">{entry.subject_name}</td>
                        <td className="px-4 py-2">{entry.class_name} {entry.division_name}</td>
                        <td className="px-4 py-2">{entry.faculty_name || '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          </div>
        </div>
      ) : null}
    </div>
  )
}
