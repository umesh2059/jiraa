import { redirect } from 'next/navigation';

export default async function ProjectIndex({ params }) {
  const { key } = await params;
  redirect(`/projects/${key}/board`);
}
