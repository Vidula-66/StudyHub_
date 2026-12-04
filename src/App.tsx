/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { ToastViewport } from './components/Layout';
import { AppProvider, useApp } from './context/AppContext';
import { AdminConsoleScreen } from './screens/AdminConsoleScreen';
import { CreateJoinGroupScreen } from './screens/CreateJoinGroupScreen';
import { DashboardScreen } from './screens/DashboardScreen';
import { GroupMembersScreen } from './screens/GroupMembersScreen';
import { GroupResourcesScreen } from './screens/GroupResourcesScreen';
import { GroupTasksScreen } from './screens/GroupTasksScreen';
import { GroupWorkspaceScreen } from './screens/GroupWorkspaceScreen';
import { LandingScreen } from './screens/LandingScreen';
import { ProfileScreen } from './screens/ProfileScreen';
import { StudyPlannerScreen } from './screens/StudyPlannerScreen';

const AppRouter: React.FC = () => {
  const { route, currentUser, isHydrating } = useApp();

  if (isHydrating) {
    return (
      <div className="min-h-screen bg-light-surface dark:bg-dark-surface text-light-on-surface-variant dark:text-dark-on-surface-variant flex items-center justify-center font-body text-body-md">
        Loading StudyHub workspace...
      </div>
    );
  }

  // Admin route has its own restricted auth guard inside AdminConsoleScreen
  if (route.name === 'admin') {
    return <AdminConsoleScreen />;
  }

  // Protected routes redirect/render Landing Sign-In when unauthenticated (FR-AUTH-03)
  if (!currentUser) {
    return <LandingScreen />;
  }

  // If an admin signed in and visits root, let them view dashboard or admin
  switch (route.name) {
    case 'landing':
      return <LandingScreen />;
    case 'dashboard':
      return <DashboardScreen />;
    case 'planner':
      return <StudyPlannerScreen />;
    case 'create_join':
      return <CreateJoinGroupScreen />;
    case 'group_workspace':
      return <GroupWorkspaceScreen groupId={route.groupId} />;
    case 'group_tasks':
      return <GroupTasksScreen groupId={route.groupId} />;
    case 'group_resources':
      return <GroupResourcesScreen groupId={route.groupId} />;
    case 'group_members':
      return <GroupMembersScreen groupId={route.groupId} />;
    case 'profile':
      return <ProfileScreen />;
    default:
      return <DashboardScreen />;
  }
};

export default function App() {
  return (
    <AppProvider>
      <AppRouter />
      <ToastViewport />
    </AppProvider>
  );
}
