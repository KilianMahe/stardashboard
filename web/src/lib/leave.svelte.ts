// Unsaved changes of the page shown (the editors), so a link out of it can ask first.

class LeaveGuard {
  /** The page shown holds changes not saved yet. */
  dirty = $state(false)
}

export const leaveGuard = new LeaveGuard()
