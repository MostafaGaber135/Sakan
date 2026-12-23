import type { Locale } from './locales';

/**
 * Server and validation messages are written in English and translated where they're shown. The
 * English text is the key.
 */
const ARABIC_MESSAGES: Record<string, string> = {
  // Accounts and sign-in
  'This email address is reserved for the demo.': 'هذا البريد محجوز للنسخة التجريبية.',
  'This is a demo, so changes are not saved.': 'هذه نسخة تجريبية، لذلك لا تُحفظ التغييرات.',
  'A real account already uses a demo ID or email, so the demo was not written.':
    'حساب حقيقي يستخدم معرّفًا أو بريدًا تجريبيًا، لذلك لم تُكتب النسخة التجريبية.',
  'A demo account belongs to another building, so nothing changed.':
    'حساب تجريبي عضو في عمارة أخرى، لذلك لم يتغير شيء.',
  'A real account belongs to the demo building, so nothing changed.':
    'حساب حقيقي عضو في العمارة التجريبية، لذلك لم يتغير شيء.',
  'Email or password is incorrect.': 'البريد الإلكتروني أو كلمة المرور غير صحيحة.',
  'Enter your email.': 'أدخل بريدك الإلكتروني.',
  'Enter a valid email.': 'أدخل بريدًا إلكترونيًا صحيحًا.',
  'Enter a valid email': 'أدخل بريدًا إلكترونيًا صحيحًا.',
  'Enter your password.': 'أدخل كلمة المرور.',
  'Enter your current password.': 'أدخل كلمة المرور الحالية.',
  'Repeat your password.': 'أعد كتابة كلمة المرور.',
  "Passwords don't match.": 'كلمتا المرور غير متطابقتين.',
  'The new passwords do not match.': 'كلمتا المرور الجديدتان غير متطابقتين.',
  'Name must be at least 2 characters.': 'يجب ألا يقل الاسم عن حرفين.',
  'Name must be at least 2 characters': 'يجب ألا يقل الاسم عن حرفين.',
  'Pick the location on the map again.': 'اختر المكان على الخريطة مرة أخرى.',
  'Name is required': 'الاسم مطلوب.',
  'Your current password is not correct.': 'كلمة المرور الحالية غير صحيحة.',
  'Your password is not correct.': 'كلمة المرور غير صحيحة.',
  'If an account uses this email, a code is on its way. Check your inbox.':
    'إذا كان هناك حساب بهذا البريد، فقد أرسلنا إليه كودًا. راجع بريدك.',
  'If the account still needs it, a new code is on its way.':
    'إذا كان الحساب ما زال يحتاج إلى التفعيل، فقد أرسلنا كودًا جديدًا.',
  'Enter the 6-digit code from the email.': 'أدخل الكود المكوّن من 6 أرقام الموجود في الرسالة.',
  'That code is not right. Check the latest email and try again.':
    'الكود غير صحيح. راجع أحدث رسالة وحاول مرة أخرى.',
  'This code no longer works. Ask for a new one.': 'هذا الكود لم يعد صالحًا. اطلب كودًا جديدًا.',
  'Another account already uses this email.': 'هذا البريد مستخدم في حساب آخر.',
  'We sent a code to the new email. Enter it below to finish the change.':
    'أرسلنا كودًا إلى البريد الجديد. أدخله بالأسفل لإتمام التغيير.',
  'Email changed. Sign in with the new one from now on.':
    'تم تغيير البريد. سجّل الدخول بالبريد الجديد من الآن.',
  'Password changed. You were signed out on every other device.':
    'تم تغيير كلمة المرور، وتم تسجيل خروجك من كل الأجهزة الأخرى.',
  'Signed out on every other device.': 'تم تسجيل الخروج من كل الأجهزة الأخرى.',
  'Use Sign out to end the session on this device.':
    'استخدم «تسجيل الخروج» لإنهاء الجلسة على هذا الجهاز.',
  'Session not found.': 'الجلسة غير موجودة.',
  'Your account was changed at the same time. Please try again.':
    'تم تعديل حسابك في الوقت نفسه. حاول مرة أخرى.',
  'Name saved.': 'تم حفظ الاسم.',
  'Photo updated.': 'تم تحديث الصورة.',
  'Only JPEG, PNG and WebP images are allowed.': 'يُسمح فقط بصور JPEG وPNG وWebP.',
  'Choose an image to upload.': 'اختر صورة لرفعها.',
  'Invalid request.': 'طلب غير صالح.',

  // Workspaces, members and invitations
  'A workspace needs at least one admin.': 'يجب أن يكون لمساحة العمل مدير واحد على الأقل.',
  'Members were changed at the same time. Please try again.':
    'تم تعديل الأعضاء في الوقت نفسه. حاول مرة أخرى.',
  'Member not found.': 'العضو غير موجود.',
  'Choose a member.': 'اختر عضوًا.',
  'This user is not a member of the workspace.': 'هذا المستخدم ليس عضوًا في مساحة العمل.',
  'This person is already a member.': 'هذا الشخص عضو بالفعل.',
  'This person already has a pending invitation.': 'هذا الشخص لديه دعوة لم تُقبل بعد.',
  'You are already a member of this workspace.': 'أنت عضو بالفعل في مساحة العمل هذه.',
  'This invitation is for a different account.': 'هذه الدعوة مرسلة لحساب آخر.',
  'This invitation is invalid or has expired.': 'هذه الدعوة غير صالحة أو انتهت صلاحيتها.',
  'This invitation is no longer open.': 'هذه الدعوة لم تعد متاحة.',
  'This invitation was already accepted or removed.': 'تم قبول هذه الدعوة أو حذفها بالفعل.',
  'Invitation declined.': 'تم رفض الدعوة.',
  'Invitation revoked.': 'تم إلغاء الدعوة.',
  'Invitation created, but the email could not be sent. Copy the link from Pending invitations and send it yourself.':
    'تم إنشاء الدعوة لكن تعذّر إرسال البريد. انسخ الرابط من «الدعوات المعلقة» وأرسله بنفسك.',
  'The new link is ready, but the email could not be sent. Copy the link instead.':
    'الرابط الجديد جاهز لكن تعذّر إرسال البريد. انسخ الرابط بدلًا من ذلك.',

  // Buildings, units and residents
  'A building with this name already exists.': 'يوجد مبنى بهذا الاسم بالفعل.',
  'Building not found.': 'المبنى غير موجود.',
  'Choose a building.': 'اختر مبنى.',
  'Unit not found.': 'الوحدة غير موجودة.',
  'Choose a unit.': 'اختر وحدة.',
  'Unit number is required.': 'رقم الوحدة مطلوب.',
  'Area must be at least 1 m².': 'يجب ألا تقل المساحة عن 1 م².',
  'This building already has a unit with this number.': 'يوجد في هذا المبنى وحدة بهذا الرقم.',
  'Someone else changed this unit at the same time. Please try again.':
    'قام شخص آخر بتعديل هذه الوحدة في الوقت نفسه. حاول مرة أخرى.',
  'Resident not found.': 'الساكن غير موجود.',
  'This member already lives in this unit.': 'هذا العضو مسجّل بالفعل في هذه الوحدة.',

  // Money
  'Enter an amount like 350 or 350.50.': 'أدخل مبلغًا مثل 350 أو 350.50.',
  'The amount must be a positive number of piasters.': 'يجب أن يكون المبلغ أكبر من صفر.',
  'The total must be a positive number of piasters.': 'يجب أن يكون الإجمالي أكبر من صفر.',
  'The period must look like 2026-11.': 'يجب أن يكون الشهر بهذا الشكل: 2026-11.',
  'Set a fee plan before generating charges.': 'حدّد خطة الرسوم قبل إصدار المستحقات.',
  'Fee plan saved.': 'تم حفظ خطة الرسوم.',
  'Payment recorded.': 'تم تسجيل الدفعة.',
  'Payment not found.': 'الدفعة غير موجودة.',
  'Payment not found or already cancelled.': 'الدفعة غير موجودة أو ملغاة بالفعل.',
  'Payment cancelled.': 'تم إلغاء الدفعة.',
  'Reload the page and try again.': 'حدّث الصفحة وحاول مرة أخرى.',
  'Payment already recorded.': 'الدفعة مسجّلة بالفعل.',
  'This payment form was already used for a different payment. Reload the page and try again.':
    'استُخدم نموذج الدفع هذا لدفعة مختلفة من قبل. حدّث الصفحة وحاول مرة أخرى.',
  'Charge not found or already cancelled.': 'المستحق غير موجود أو ملغى بالفعل.',
  'This is a share of a bill. Cancel the bill on the Expenses page.':
    'هذا نصيب من فاتورة. ألغِ الفاتورة من صفحة المصروفات.',
  'Charge cancelled.': 'تم إلغاء المستحق.',
  'The move-in date cannot be in the future.': 'تاريخ السكن لا يمكن أن يكون في المستقبل.',
  'The move-in date must be before the move-out date.':
    'تاريخ السكن يجب أن يكون قبل تاريخ المغادرة.',
  'This date overlaps an earlier stay in this unit.':
    'هذا التاريخ يتداخل مع إقامة سابقة في هذه الوحدة.',
  'Choose the move-in date.': 'اختر تاريخ السكن.',
  'Move-in date saved.': 'تم حفظ تاريخ السكن.',
  'Expense not found or already cancelled.': 'المصروف غير موجود أو ملغى بالفعل.',
  'Expense cancelled.': 'تم إلغاء المصروف.',
  'Say why it is being cancelled.': 'اكتب سبب الإلغاء.',
  'Payment recorded, but the receipt could not be saved. Attach it from the statement.':
    'تم تسجيل الدفعة لكن تعذّر حفظ الإيصال. أرفقه من كشف الحساب.',
  'Receipt added.': 'تمت إضافة الإيصال.',
  'Only the treasurer or an admin can add receipts.':
    'إضافة الإيصالات متاحة لأمين الصندوق أو المدير فقط.',
  'Describe the expense.': 'اكتب وصفًا للمصروف.',
  'Expense recorded.': 'تم تسجيل المصروف.',
  'Add units before splitting a bill.': 'أضف وحدات قبل تقسيم الفاتورة.',
  'No unit has anything to split this bill by.': 'لا توجد وحدة يمكن تقسيم الفاتورة عليها.',
  'At least one weight must be more than zero.': 'يجب أن تكون قيمة واحدة على الأقل أكبر من صفر.',
  'Weights must be whole numbers that are zero or more.':
    'يجب أن تكون القيم أرقامًا صحيحة تساوي صفرًا أو أكثر.',

  // Maintenance
  'Give the problem a short title.': 'اكتب عنوانًا قصيرًا للمشكلة.',
  'Describe the problem.': 'صف المشكلة.',
  'Request not found.': 'الطلب غير موجود.',
  'Request not found or already closed.': 'الطلب غير موجود أو مغلق بالفعل.',
  'This request is closed.': 'هذا الطلب مغلق.',
  'Only an admin can assign requests.': 'إسناد الطلبات متاح للمدير فقط.',
  'Choose a staff member.': 'اختر أحد أفراد فريق العمل.',
  'You cannot move this request to that status.': 'لا يمكنك نقل الطلب إلى هذه الحالة.',
  'Someone else changed this request. Refresh and try again.':
    'قام شخص آخر بتعديل هذا الطلب. حدّث الصفحة وحاول مرة أخرى.',
  'You can only report problems in your own unit.': 'يمكنك الإبلاغ عن مشكلات وحدتك فقط.',
  'Write a comment.': 'اكتب تعليقًا.',
  'Comment not found.': 'التعليق غير موجود.',
  // Chat
  'Write a message.': 'اكتب رسالة.',
  'Give the group a name.': 'اكتب اسمًا للمجموعة.',
  'Add at least one other member to the group.': 'أضف عضوًا آخر واحدًا على الأقل إلى المجموعة.',
  'That person is not a member of this building.': 'هذا الشخص ليس عضوًا في هذا العقار.',
  'Pick someone other than yourself.': 'اختر شخصًا غيرك.',
  'A group can have up to 50 members.': 'يمكن أن تضم المجموعة 50 عضوًا على الأكثر.',
  'Chat not found.': 'المحادثة غير موجودة.',
  'Message not found.': 'الرسالة غير موجودة.',
  'This message can no longer be edited.': 'لم يعد بالإمكان تعديل هذه الرسالة.',
  'This message can no longer be deleted for everyone.':
    'لم يعد بالإمكان حذف هذه الرسالة لدى الجميع.',
  'You cannot react to this message.': 'لا يمكنك التفاعل مع هذه الرسالة.',
  'Pick one of the offered emojis.': 'اختر أحد الرموز المتاحة.',
  'This message cannot be forwarded.': 'لا يمكن إعادة توجيه هذه الرسالة.',
  'You can forward a message to up to 5 chats at once.':
    'يمكنك إعادة توجيه الرسالة إلى 5 محادثات على الأكثر في المرة الواحدة.',
  'Pick chats you are part of.': 'اختر محادثات أنت عضو فيها.',
  'Only group chats can be changed this way.': 'يمكن تعديل المجموعات فقط بهذه الطريقة.',
  'Only group admins can do that.': 'هذا الإجراء متاح لمشرفي المجموعة فقط.',
  'That person is not in this group.': 'هذا الشخص ليس في المجموعة.',
  'Everyone you picked is already in the group.': 'كل من اخترتهم موجودون في المجموعة بالفعل.',
  'Use "Leave group" to leave it yourself.': 'استخدم "مغادرة المجموعة" لتغادرها بنفسك.',
  'Keep the description under 500 characters.': 'اجعل الوصف أقل من 500 حرف.',
  'Pick at least one member to add.': 'اختر عضوًا واحدًا على الأقل لإضافته.',
  'That upload does not belong to this chat.': 'هذا الملف المرفوع لا يخص هذه المحادثة.',
  'The upload could not be found. Try again.': 'لم يتم العثور على الملف المرفوع. حاول مرة أخرى.',
  'This file type or size is not allowed.': 'نوع هذا الملف أو حجمه غير مسموح به.',
  'Upload refused.': 'تم رفض الرفع.',
  'You can pin up to 3 chats.': 'يمكنك تثبيت 3 محادثات على الأكثر.',
  'This browser cannot show notifications.': 'هذا المتصفح لا يعرض الإشعارات.',
  'That location could not be read. Try again.': 'تعذّرت قراءة هذا الموقع. حاول مرة أخرى.',
  'Pick one of the offered reactions.': 'اختر أحد التفاعلات المتاحة.',
  'Status updated.': 'تم تحديث الحالة.',
  'Assigned.': 'تم الإسناد.',
  'Photo added.': 'تمت إضافة الصورة.',

  // Announcements and polls
  'Give the announcement a title.': 'اكتب عنوانًا للإعلان.',
  'Write the announcement.': 'اكتب نص الإعلان.',
  'Announcement not found.': 'الإعلان غير موجود.',
  'Announcement posted.': 'تم نشر الإعلان.',
  'Saved.': 'تم الحفظ.',
  'Someone else changed the pinned announcements. Please try again.':
    'قام شخص آخر بتعديل الإعلانات المثبتة. حاول مرة أخرى.',
  'Write the question.': 'اكتب السؤال.',
  'Write at least two options, one per line.': 'اكتب خيارين على الأقل، كل خيار في سطر.',
  'A poll can have up to 10 options.': 'يمكن أن يحتوي التصويت على 10 خيارات بحد أقصى.',
  'Each option must be 100 characters or less.': 'يجب ألا يزيد كل خيار عن 100 حرف.',
  'Every option must be different.': 'يجب أن تكون الخيارات مختلفة.',
  'Choose when the poll closes.': 'اختر موعد انتهاء التصويت.',
  'The closing time must be in the future.': 'يجب أن يكون موعد الانتهاء في المستقبل.',
  'Choose an option.': 'اختر خيارًا.',
  'Choose one of the options.': 'اختر أحد الخيارات.',
  'Poll not found.': 'التصويت غير موجود.',
  'Poll not found or already closed.': 'التصويت غير موجود أو انتهى بالفعل.',
  'This poll is closed.': 'هذا التصويت انتهى.',
  'Only the representative of this unit can vote.': 'التصويت متاح لممثل الوحدة فقط.',
  'This unit has just voted. Refresh to see the vote.':
    'صوّتت هذه الوحدة للتو. حدّث الصفحة لترى التصويت.',
  'Your vote is saved. You can change it until the poll closes.':
    'تم حفظ صوتك، ويمكنك تغييره حتى انتهاء التصويت.',
};

type MessagePattern = { match: RegExp; ar: (...groups: string[]) => string };

const ARABIC_PATTERNS: MessagePattern[] = [
  {
    match: /^This unit is already charged for (\d{4}-\d{2})\.$/,
    ar: (period) => `الوحدة عليها مستحق ${period} بالفعل.`,
  },
  {
    match: /^Charged (\d{4}-\d{2}) again\.$/,
    ar: (period) => `تم إصدار مستحق ${period} مرة أخرى.`,
  },
  {
    match: /^Too many attempts\. Try again in (\d+) minutes?\.$/,
    ar: (minutes) => `محاولات كثيرة. حاول مرة أخرى بعد ${minutes} دقيقة.`,
  },
  {
    match: /^Use at least (\d+) characters\.$/,
    ar: (count) => `استخدم ${count} أحرف على الأقل.`,
  },
  { match: /^Use at most (\d+) characters\.$/, ar: (count) => `استخدم ${count} حرفًا بحد أقصى.` },
  {
    match: /^Name must be at most (\d+) characters\.$/,
    ar: (count) => `يجب ألا يزيد الاسم عن ${count} حرفًا.`,
  },
  {
    match: /^The image must be (\d+) MB or smaller\.$/,
    ar: (size) => `يجب ألا يزيد حجم الصورة عن ${size} ميجابايت.`,
  },
  {
    match: /^We detected .+\. Upload a JPG, PNG or WebP image\.$/,
    ar: () => 'هذا الملف ليس صورة. ارفع صورة JPG أو PNG أو WebP.',
  },
  {
    match: /^You can pin up to (\d+) announcements\.$/,
    ar: (count) => `يمكنك تثبيت ${count} إعلانات بحد أقصى.`,
  },
  {
    match: /^Invitation sent to (.+)\.$/,
    ar: (email) => `تم إرسال الدعوة إلى ${email}.`,
  },
  {
    match: /^Invitation sent again to (.+)\.$/,
    ar: (email) => `تمت إعادة إرسال الدعوة إلى ${email}.`,
  },
  {
    match: /^Charged (\d+) units for (\S+)\. (\d+) were already charged\.$/,
    ar: (created, period, skipped) =>
      `تم إصدار مستحقات ${created} وحدة عن ${period}. ${skipped} كانت صادرة بالفعل.`,
  },
  {
    match: /^You are the last admin of (.+)\. Make another member an admin first\.$/,
    ar: (workspace) => `أنت آخر مدير في ${workspace}. اجعل عضوًا آخر مديرًا أولًا.`,
  },
  {
    match: /^Password needs: (.+)\.$/,
    ar: (rules) => `كلمة المرور تحتاج إلى: ${translatePasswordRules(rules)}.`,
  },
];

const PASSWORD_RULE_NAMES: Record<string, string> = {
  'uppercase and lowercase letters': 'حروف كبيرة وصغيرة',
  'at least one number': 'رقم واحد على الأقل',
};

function translatePasswordRules(rules: string) {
  return rules
    .split(', ')
    .map((rule) => PASSWORD_RULE_NAMES[rule] ?? rule)
    .join('، ');
}

function translateToArabic(message: string) {
  const exact = ARABIC_MESSAGES[message];
  if (exact) {
    return exact;
  }
  for (const pattern of ARABIC_PATTERNS) {
    const found = message.match(pattern.match);
    if (found) {
      return pattern.ar(...found.slice(1));
    }
  }
  return message;
}

/** Unknown messages are shown as they are. */
export function translateMessage(message: string, locale: Locale) {
  return locale === 'ar' ? translateToArabic(message) : message;
}

export function hasArabicTranslation(message: string) {
  return translateToArabic(message) !== message;
}
