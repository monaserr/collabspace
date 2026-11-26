// Pages whose source frames are not captured yet (Dashboard, Ask AI, Files,
// Sign in/Up). They ship as honest placeholders until the captures land -
// never presented as finished design.

const Stub = ({ name }) => (
  <div className="page">
    <h1 className="page-title">{name}</h1>
    <div className="card muted">
      This screen is being rebuilt against its source frame. The layout lands with the capture pass.
    </div>
  </div>
);

export const Dashboard = () => <Stub name="Dashboard" />;
export const AskAi = () => <Stub name="Ask AI" />;
export const FilesPage = () => <Stub name="Files" />;
export const SignIn = () => <Stub name="Sign In" />;
export const SignUp = () => <Stub name="Sign Up" />;
