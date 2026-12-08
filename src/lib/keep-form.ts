import { startTransition, type FormEvent } from "react";

/**
 * Submit a form to a useActionState action WITHOUT React clearing the fields afterwards.
 * (React 19 resets a <form action={…}> once the action finishes, so an error like "SKU already used"
 * or "wrong password" used to wipe everything the person had typed.) Use as: onSubmit={keepFields(action)}
 */
export function keepFields(action: (fd: FormData) => void) {
  return (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget, (e.nativeEvent as SubmitEvent).submitter);
    startTransition(() => action(fd));
  };
}
