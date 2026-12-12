import styles from './GitBranches.module.css'

const branch = 'M48 66C85 66 66 25 106 25H174C211 25 193 66 229 66'

export default function GitBranches() {
  return (
    <svg
      aria-hidden="true"
      className={styles.diagram}
      viewBox="0 0 360 130"
      fill="none"
      strokeWidth="2"
      strokeLinecap="round"
    >
      <path d="M0 66H360" stroke="#90b9ff" />
      <path d="M279 66C311 66 290 25 331 25H360" stroke="#5486e6" />
      <path d={branch} stroke="#8ae3ff" />
      <path d="M125 66C158 66 145 106 179 106H240C278 106 264 66 304 66" stroke="#adc2ff" />
      <g fill="#153faa" stroke="#c9e5ff">
        {[4, 48, 125, 179, 304, 352].map((x) => (
          <circle key={x} cx={x} cy="66" r="4" />
        ))}
        <circle cx="108" cy="25" r="4" stroke="#8ae3ff" />
        <circle cx="165" cy="25" r="4" stroke="#8ae3ff" />
        <circle cx="184" cy="106" r="4" stroke="#adc2ff" />
        <circle cx="236" cy="106" r="4" stroke="#adc2ff" />
        <circle cx="331" cy="25" r="4" stroke="#5486e6" />
      </g>
      <path d={branch} className={styles.trace} pathLength="100" stroke="white" strokeWidth="5" />
      <circle cx="229" cy="66" r="15" fill="#86ffdb" opacity=".21" />
      <circle cx="229" cy="66" r="7" stroke="white" fill="#5aefc5" />
    </svg>
  )
}
