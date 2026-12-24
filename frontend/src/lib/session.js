import { createContext, useContext } from 'react';

// { user, isAdmin, branches, branchId, setBranchId, refresh, reloadBranches }
export const SessionContext = createContext(null);
export const useSession = () => useContext(SessionContext);
