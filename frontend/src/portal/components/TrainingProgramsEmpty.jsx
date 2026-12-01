import EmptyState from './EmptyState.jsx'

export default function TrainingProgramsEmpty() {
  return (
    <EmptyState
      eyebrow="Training Programs"
      title="No training programs are available yet"
      message="We are currently curating learning opportunities for your account. Once a program is published, it will appear here and you will receive a dashboard notification."
    />
  )
}
