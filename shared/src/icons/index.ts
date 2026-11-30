import calendarTodayFillSvg from '@material-symbols/svg-300/rounded/calendar_today-fill.svg?raw';
import addSvg from '@material-symbols/svg-400/rounded/add.svg?raw';
import adminPanelSettingsSvg from '@material-symbols/svg-400/rounded/admin_panel_settings.svg?raw';
import arrowBackSvg from '@material-symbols/svg-400/rounded/arrow_back.svg?raw';
import barChartSvg from '@material-symbols/svg-400/rounded/bar_chart.svg?raw';
import calendarTodaySvg from '@material-symbols/svg-400/rounded/calendar_today.svg?raw';
import checkSvg from '@material-symbols/svg-400/rounded/check.svg?raw';
import closeSvg from '@material-symbols/svg-400/rounded/close.svg?raw';
import contentCopySvg from '@material-symbols/svg-400/rounded/content_copy.svg?raw';
import deleteSvg from '@material-symbols/svg-400/rounded/delete.svg?raw';
import editSvg from '@material-symbols/svg-400/rounded/edit.svg?raw';
import editLineSvg from '@material-symbols/svg-400/rounded/edit_line.svg?raw';
import errorSvg from '@material-symbols/svg-400/rounded/error.svg?raw';
import filterListSvg from '@material-symbols/svg-400/rounded/filter_list.svg?raw';
import homeFillSvg from '@material-symbols/svg-400/rounded/home-fill.svg?raw';
import homeSvg from '@material-symbols/svg-400/rounded/home.svg?raw';
import locationOnFillSvg from '@material-symbols/svg-400/rounded/location_on-fill.svg?raw';
import locationOnSvg from '@material-symbols/svg-400/rounded/location_on.svg?raw';
import logoutSvg from '@material-symbols/svg-400/rounded/logout.svg?raw';
import moreVertSvg from '@material-symbols/svg-400/rounded/more_vert.svg?raw';
import myLocationSvg from '@material-symbols/svg-400/rounded/my_location.svg?raw';
import notificationsSvg from '@material-symbols/svg-400/rounded/notifications.svg?raw';
import personAddSvg from '@material-symbols/svg-400/rounded/person_add.svg?raw';
import photoCameraSvg from '@material-symbols/svg-400/rounded/photo_camera.svg?raw';
import photoLibraryFillSvg from '@material-symbols/svg-400/rounded/photo_library-fill.svg?raw';
import photoLibrarySvg from '@material-symbols/svg-400/rounded/photo_library.svg?raw';
import removeSvg from '@material-symbols/svg-400/rounded/remove.svg?raw';
import scheduleSvg from '@material-symbols/svg-400/rounded/schedule.svg?raw';
import sortSvg from '@material-symbols/svg-400/rounded/sort.svg?raw';
import tuneSvg from '@material-symbols/svg-400/rounded/tune.svg?raw';
import visibilitySvg from '@material-symbols/svg-400/rounded/visibility.svg?raw';
import visibilityOffSvg from '@material-symbols/svg-400/rounded/visibility_off.svg?raw';

function toIonIcon(svgContent: string): string {
  return `data:image/svg+xml;utf8,${svgContent.trim()}`;
}

function extractPath(svgContent: string): string {
  const match = new RegExp(/d="([^"]+)"/).exec(svgContent);
  return match?.[1] ?? '';
}

export const iconHome = toIonIcon(homeSvg);
export const iconAdd = toIonIcon(addSvg);
export const iconHomeFilled = toIonIcon(homeFillSvg);
export const iconBarChart = toIonIcon(barChartSvg);
export const iconPhotoLibrary = toIonIcon(photoLibrarySvg);
export const iconPhotoLibraryFilled = toIonIcon(photoLibraryFillSvg);
export const iconAdminPanelSettings = toIonIcon(adminPanelSettingsSvg);
export const iconVerifiedUser = iconAdminPanelSettings;
export const iconNotifications = toIonIcon(notificationsSvg);
export const iconTune = toIonIcon(tuneSvg);
export const iconFilterList = toIonIcon(filterListSvg);
export const iconSort = toIonIcon(sortSvg);
export const iconCalendar = toIonIcon(calendarTodayFillSvg);
export const iconCalendarToday = toIonIcon(calendarTodaySvg);
export const iconCalendarTodayFilled = iconCalendar;
export const iconLocationOn = toIonIcon(locationOnSvg);
export const iconLocationOnFilled = toIonIcon(locationOnFillSvg);
export const iconSchedule = toIonIcon(scheduleSvg);
export const iconArrowBack = toIonIcon(arrowBackSvg);
export const iconPersonAdd = toIonIcon(personAddSvg);
export const iconClose = toIonIcon(closeSvg);
export const iconContentCopy = toIonIcon(contentCopySvg);
export const iconDelete = toIonIcon(deleteSvg);
export const iconMoreVert = toIonIcon(moreVertSvg);
export const iconError = toIonIcon(errorSvg);
export const iconLogout = toIonIcon(logoutSvg);
export const iconEdit = toIonIcon(editLineSvg);
export const iconEditLine = iconEdit;
export const iconEditStandard = toIonIcon(editSvg);
export const iconPhotoCamera = toIonIcon(photoCameraSvg);
export const iconCheck = toIonIcon(checkSvg);
export const iconRemove = toIonIcon(removeSvg);
export const iconVisibility = toIonIcon(visibilitySvg);
export const iconVisibilityOff = toIonIcon(visibilityOffSvg);

export const pathClose = extractPath(closeSvg);
export const pathCheck = extractPath(checkSvg);
export const pathRemove = extractPath(removeSvg);
export const pathLocationOn = extractPath(locationOnSvg);
export const pathLocationOnFilled = extractPath(locationOnFillSvg);
export const pathMyLocation = extractPath(myLocationSvg);
export const pathSchedule = extractPath(scheduleSvg);
export const pathContentCopy = extractPath(contentCopySvg);
export const pathVisibility = extractPath(visibilitySvg);
export const pathVisibilityOff = extractPath(visibilityOffSvg);
export const pathFilterList = extractPath(filterListSvg);
