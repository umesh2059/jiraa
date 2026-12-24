import './globals.css';

export const metadata = {
  title: 'Jira Clone',
  description: 'Plan, track and ship work with your team',
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
