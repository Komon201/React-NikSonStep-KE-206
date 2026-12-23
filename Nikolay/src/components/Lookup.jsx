export default function Lookup({ label, items, value, onChange, disabled }) {
  return <label>{label}
    <select disabled={disabled} value={value} onChange={e => onChange(e.target.value)}>
      {items.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
    </select>
  </label>
}
