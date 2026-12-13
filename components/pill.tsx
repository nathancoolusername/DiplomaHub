

export default function Pill({ children, className = ''}: { children: string, className?: string}) {
    return (<span className={`${className} transition font-semibold uppercase cursor-pointer`}>
                {children}
            </span>)
}