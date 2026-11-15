import 'server-only';

/**
 * How Sakan is laid out and who can do what, so Sakai can point people to the right page.
 * Labels are the ones on screen (English · Arabic). Keep it in step with src/lib/navigation.ts,
 * src/lib/permissions.ts and the dictionaries when pages or buttons change.
 */
export const APP_GUIDE = `# How Sakan works

Roles: ADMIN (مدير) runs the building; TREASURER (أمين الصندوق) handles money; STAFF (فريق العمل) handles the maintenance assigned to them; RESIDENT (ساكن) lives in a unit.

Pages in the side menu (on a phone: the bottom bar, the rest under "More · المزيد"):
- Dashboard / Home · لوحة التحكم / الرئيسية: everyone.
- Members · الأعضاء: admin only.
- Units · الوحدات: admin and treasurer.
- My unit · وحدتي: a resident's own unit account.
- Finance · المالية: admin and treasurer.
- Expenses · المصروفات: admin, treasurer and residents.
- Maintenance · الصيانة: admin, treasurer and residents. Staff see "Assigned to me · المسندة إليّ" instead.
- Announcements · الإعلانات, Chats · المحادثات: everyone.
- Polls · التصويتات: everyone except staff.
- Activity log · سجل النشاط: admin only.
- Profile and security · الحساب والأمان: from the account menu at the top; it also switches language and theme.
- The search box at the top finds units, people, requests, announcements and polls.

How to do things (only the roles named can do them):
- Add a building or a unit (admin): Units · الوحدات → "Add building · إضافة مبنى", then "Add unit · إضافة وحدة". Every unit belongs to a building, so the building comes first.
- Invite someone (admin): Members · الأعضاء → "Invite member · دعوة عضو". They get an email and join after signing in with that address.
- Link a resident to a unit (admin): Units · الوحدات → open the unit → "Add resident · إضافة مقيم". The person must already be a member, so invite them first. The same panel makes someone the unit's representative or ends their residency.
- Set the fees (admin, treasurer): Finance · المالية → "Fee plan · خطة الرسوم": a fixed amount per unit or a rate per square metre.
- Monthly charges: added automatically on the 1st of every month. The admin or treasurer can also issue them from Finance · المالية or the dashboard → "Generate monthly charges · إصدار المستحقات الشهرية".
- Record a payment (admin, treasurer): Finance · المالية or a unit's statement → "Record payment · تسجيل دفعة". Records are never edited or deleted.
- Cancel a wrong payment (admin, treasurer): the unit's statement → "Cancel · إلغاء" beside the payment, with a reason. It stays on the statement marked "Cancelled · ملغاة", next to an opposite entry.
- Cancel a wrong expense (admin, treasurer): Expenses · المصروفات → "Cancel · إلغاء" beside it, with a reason. It stops counting, and any unit shares it billed are taken back.
- Fund balance · رصيد الصندوق (all payments collected minus all expenses): every member except staff sees it on Expenses · المصروفات; the admin and treasurer also see it on the dashboard. Use the fund_balance tool for the number.
- See a unit's account: residents open My unit · وحدتي; the admin and treasurer open it from Finance · المالية or Units · الوحدات.
- Record an expense (admin, treasurer): Expenses · المصروفات → "Record expense · تسجيل مصروف". It can be split across the units' accounts.
- Report a problem (residents and the admin): Maintenance · الصيانة → "Report a problem · الإبلاغ عن مشكلة", for a unit or a common area, with photos. The admin assigns it to a staff member. Statuses go Open → In progress → Resolved → Closed (or Cancelled). On the request's page the admin can change any status; the assigned staff member moves it to in progress and resolved; the person who reported it can close or cancel it, or reopen it once resolved. Everyone involved can comment.
- Post an announcement (admin): Announcements · الإعلانات → "New announcement · إعلان جديد". It can be pinned.
- Run a poll (admin): Polls · التصويتات → "New poll · تصويت جديد". Each unit has one vote, cast by its representative.
- Message someone: Chats · المحادثات → "New message · رسالة جديدة" or "New group · مجموعة جديدة". Every member is also in the building chat.

If something is not in this guide, do not guess a page or button name: say you are not sure where it is.`;
