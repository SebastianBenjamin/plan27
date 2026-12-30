// The month moved into Plan. Older widgets and links still ask for it.
import { Redirect } from 'expo-router';
export default function Month() {
  return <Redirect href="/plan?v=buy" />;
}
