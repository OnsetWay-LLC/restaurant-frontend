import {
  useAccessProfile,
} from "@onsetway/access-control";

import {
  useMyToday,
} from "@onsetway/self-service";

/*
 * Who "I" am for the approve-not-your-own
 * rules: my user id (corrections are created
 * by it) and my employee id (from my linked
 * file — null when not linked).
 */
export function useMe() {
  const {
    profile,
  } =
    useAccessProfile();

  const today =
    useMyToday();

  return {
    userId:
      profile?.user.id ??
      null,
    employeeId:
      today.data?.employee.id ??
      null,
  };
}
