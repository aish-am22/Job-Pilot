import { Document, Page, StyleSheet, Text, View } from "@react-pdf/renderer";
import type { ProfileFormValues } from "@/types/profile";

export type GeneratedResumeContent = {
  professional_summary: string;
  work_experience: Array<{ responsibilities: string[] }>;
};

const styles = StyleSheet.create({
  page: {
    paddingTop: 38,
    paddingBottom: 38,
    paddingHorizontal: 46,
    fontFamily: "Helvetica",
    fontSize: 9.2,
    color: "black",
    lineHeight: 1.38,
  },
  header: { marginBottom: 15 },
  name: { fontSize: 21, fontWeight: "bold", marginBottom: 4, lineHeight: 1.25 },
  title: { fontSize: 11, color: "gray", marginBottom: 6, lineHeight: 1.35 },
  contact: { fontSize: 8.5, color: "gray", lineHeight: 1.4 },
  section: { marginBottom: 12 },
  sectionTitle: { fontSize: 10, fontWeight: "bold", marginBottom: 5, lineHeight: 1.3 },
  paragraph: { fontSize: 9, lineHeight: 1.42 },
  role: { marginBottom: 9 },
  roleHeading: { fontSize: 9, fontWeight: "bold", lineHeight: 1.35 },
  roleMeta: { fontSize: 8, color: "gray", marginBottom: 4, lineHeight: 1.35 },
  bullet: { fontSize: 8.5, marginLeft: 8, marginBottom: 3, lineHeight: 1.4 },
  skills: { fontSize: 8.5, lineHeight: 1.4 },
});

function formatMonth(value: string): string {
  const match = /^(\d{4})-(\d{2})$/.exec(value);
  if (!match) return value;
  const month = Number(match[2]);
  if (month < 1 || month > 12) return value;
  return new Intl.DateTimeFormat("en", { month: "short", year: "numeric", timeZone: "UTC" })
    .format(new Date(Date.UTC(Number(match[1]), month - 1, 1)));
}

function roleDates(start: string, end: string, current: boolean): string {
  const startDate = formatMonth(start);
  const endDate = current ? "Present" : formatMonth(end);
  if (!startDate) return endDate;
  if (!endDate) return startDate;
  return `${startDate} – ${endDate}`;
}

export function GeneratedResume({ profile, content }: { profile: ProfileFormValues; content: GeneratedResumeContent }) {
  const education = [
    profile.education.degree,
    profile.education.field_of_study,
    profile.education.institution,
    profile.education.graduation_year,
  ].map((value) => value.trim()).filter(Boolean);
  const roles = profile.work_experience.filter((role) =>
    role.company.trim() || role.title.trim() || role.responsibilities.trim(),
  );
  const contact = [profile.email, profile.phone, profile.location, profile.linkedin_url, profile.portfolio_url]
    .map((value) => value.trim())
    .filter(Boolean);
  const skills = profile.skills.map((skill) => skill.trim()).filter(Boolean);

  return (
    <Document title={`${profile.full_name} Resume`} author={profile.full_name}>
      <Page size="A4" style={styles.page}>
        <View style={styles.header}>
          <Text style={styles.name}>{profile.full_name}</Text>
          {profile.current_title && <Text style={styles.title}>{profile.current_title}</Text>}
          {contact.length > 0 && <Text style={styles.contact}>{contact.join("  •  ")}</Text>}
        </View>

        {content.professional_summary && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Professional Summary</Text>
            <Text style={styles.paragraph}>{content.professional_summary}</Text>
          </View>
        )}

        {roles.length > 0 && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Work Experience</Text>
            {roles.map((role, index) => (
              <View style={styles.role} key={`${role.company}-${role.title}-${index}`}>
                <Text style={styles.roleHeading}>{[role.title, role.company].filter(Boolean).join(" · ")}</Text>
                {roleDates(role.start_date, role.end_date, role.currently_working) && (
                  <Text style={styles.roleMeta}>{roleDates(role.start_date, role.end_date, role.currently_working)}</Text>
                )}
                {(content.work_experience[index]?.responsibilities ?? []).map((responsibility, itemIndex) => (
                  <Text style={styles.bullet} key={`${index}-${itemIndex}`}>• {responsibility}</Text>
                ))}
              </View>
            ))}
          </View>
        )}

        {education.length > 0 && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Education</Text>
            <Text style={styles.paragraph}>{education.join(" · ")}</Text>
          </View>
        )}

        {skills.length > 0 && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Skills</Text>
            <Text style={styles.skills}>{skills.join(" · ")}</Text>
          </View>
        )}
      </Page>
    </Document>
  );
}
