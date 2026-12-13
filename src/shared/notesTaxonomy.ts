export interface DefaultTopicSeed {
  topicId: string;
  name: string;
  driveFolderName: string;
  order: number;
}

export interface DefaultSubjectSeed {
  subjectId: string;
  name: string;
  driveFolderName: string;
  order: number;
  topics: DefaultTopicSeed[];
}

export const DRIVE_ROOT_FOLDER_NAME = 'SAU Tayari - Entry Test 2027';

export const DEFAULT_NOTES_TAXONOMY: DefaultSubjectSeed[] = [
  {
    subjectId: 'subj_biology',
    name: 'Biology',
    driveFolderName: '01 Biology',
    order: 1,
    topics: [
      { topicId: 'topic_bio_cell_biology', name: 'Cell Biology', driveFolderName: '01 Cell Biology', order: 1 },
      { topicId: 'topic_bio_biological_molecules', name: 'Biological Molecules', driveFolderName: '02 Biological Molecules', order: 2 },
      { topicId: 'topic_bio_enzymes', name: 'Enzymes', driveFolderName: '03 Enzymes', order: 3 },
      { topicId: 'topic_bio_bioenergetics', name: 'Bioenergetics', driveFolderName: '04 Bioenergetics', order: 4 },
      { topicId: 'topic_bio_biodiversity', name: 'Biodiversity', driveFolderName: '05 Biodiversity', order: 5 },
      { topicId: 'topic_bio_plant_physiology', name: 'Plant Physiology', driveFolderName: '06 Plant Physiology', order: 6 },
      { topicId: 'topic_bio_human_physiology', name: 'Human Physiology', driveFolderName: '07 Human Physiology', order: 7 },
      { topicId: 'topic_bio_genetics_inheritance', name: 'Genetics & Inheritance', driveFolderName: '08 Genetics & Inheritance', order: 8 },
      { topicId: 'topic_bio_biotechnology', name: 'Biotechnology', driveFolderName: '09 Biotechnology', order: 9 },
      { topicId: 'topic_bio_ecology_environment', name: 'Ecology & Environment', driveFolderName: '10 Ecology & Environment', order: 10 },
    ],
  },
  {
    subjectId: 'subj_chemistry',
    name: 'Chemistry',
    driveFolderName: '02 Chemistry',
    order: 2,
    topics: [
      { topicId: 'topic_chem_atomic_structure', name: 'Atomic Structure', driveFolderName: '01 Atomic Structure', order: 1 },
      { topicId: 'topic_chem_chemical_bonding', name: 'Chemical Bonding', driveFolderName: '02 Chemical Bonding', order: 2 },
      { topicId: 'topic_chem_stoichiometry', name: 'Stoichiometry', driveFolderName: '03 Stoichiometry', order: 3 },
      { topicId: 'topic_chem_thermochemistry', name: 'Thermochemistry', driveFolderName: '04 Thermochemistry', order: 4 },
      { topicId: 'topic_chem_chemical_equilibrium', name: 'Chemical Equilibrium', driveFolderName: '05 Chemical Equilibrium', order: 5 },
      { topicId: 'topic_chem_electrochemistry', name: 'Electrochemistry', driveFolderName: '06 Electrochemistry', order: 6 },
      { topicId: 'topic_chem_periodic_table', name: 'Periodic Table & Periodicity', driveFolderName: '07 Periodic Table & Periodicity', order: 7 },
      { topicId: 'topic_chem_organic_chemistry', name: 'Organic Chemistry Fundamentals', driveFolderName: '08 Organic Chemistry Fundamentals', order: 8 },
      { topicId: 'topic_chem_hydrocarbons', name: 'Hydrocarbons & Functional Groups', driveFolderName: '09 Hydrocarbons & Functional Groups', order: 9 },
      { topicId: 'topic_chem_environmental', name: 'Environmental & Agricultural Chemistry', driveFolderName: '10 Environmental & Agricultural Chemistry', order: 10 },
    ],
  },
  {
    subjectId: 'subj_physics',
    name: 'Physics',
    driveFolderName: '03 Physics',
    order: 3,
    topics: [
      { topicId: 'topic_phys_measurements_vectors', name: 'Measurements & Vectors', driveFolderName: '01 Measurements & Vectors', order: 1 },
      { topicId: 'topic_phys_kinematics_motion', name: 'Kinematics & Motion', driveFolderName: '02 Kinematics & Motion', order: 2 },
      { topicId: 'topic_phys_work_energy_power', name: 'Work, Energy & Power', driveFolderName: '03 Work, Energy & Power', order: 3 },
      { topicId: 'topic_phys_circular_rotational', name: 'Circular & Rotational Motion', driveFolderName: '04 Circular & Rotational Motion', order: 4 },
      { topicId: 'topic_phys_waves_optics', name: 'Waves & Optics', driveFolderName: '05 Waves & Optics', order: 5 },
      { topicId: 'topic_phys_thermodynamics', name: 'Thermodynamics', driveFolderName: '06 Thermodynamics', order: 6 },
      { topicId: 'topic_phys_electrostatics_current', name: 'Electrostatics & Current Electricity', driveFolderName: '07 Electrostatics & Current Electricity', order: 7 },
      { topicId: 'topic_phys_electromagnetism', name: 'Electromagnetism', driveFolderName: '08 Electromagnetism', order: 8 },
      { topicId: 'topic_phys_modern_physics', name: 'Modern Physics', driveFolderName: '09 Modern Physics', order: 9 },
    ],
  },
  {
    subjectId: 'subj_english',
    name: 'English',
    driveFolderName: '04 English',
    order: 4,
    topics: [
      { topicId: 'topic_eng_grammar_tenses', name: 'Grammar & Tenses', driveFolderName: '01 Grammar & Tenses', order: 1 },
      { topicId: 'topic_eng_parts_of_speech', name: 'Parts of Speech', driveFolderName: '02 Parts of Speech', order: 2 },
      { topicId: 'topic_eng_prepositions_articles', name: 'Prepositions & Articles', driveFolderName: '03 Prepositions & Articles', order: 3 },
      { topicId: 'topic_eng_active_passive', name: 'Active & Passive Voice', driveFolderName: '04 Active & Passive Voice', order: 4 },
      { topicId: 'topic_eng_direct_indirect', name: 'Direct & Indirect Narration', driveFolderName: '05 Direct & Indirect Narration', order: 5 },
      { topicId: 'topic_eng_vocabulary_synonyms', name: 'Vocabulary, Synonyms & Antonyms', driveFolderName: '06 Vocabulary, Synonyms & Antonyms', order: 6 },
      { topicId: 'topic_eng_sentence_correction', name: 'Sentence Correction', driveFolderName: '07 Sentence Correction', order: 7 },
      { topicId: 'topic_eng_reading_comprehension', name: 'Reading Comprehension', driveFolderName: '08 Reading Comprehension', order: 8 },
    ],
  },
  {
    subjectId: 'subj_general_knowledge',
    name: 'General Knowledge',
    driveFolderName: '05 General Knowledge',
    order: 5,
    topics: [
      { topicId: 'topic_gk_pakistan_studies', name: 'Pakistan Studies & History', driveFolderName: '01 Pakistan Studies & History', order: 1 },
      { topicId: 'topic_gk_sindh_gk', name: 'Sindh General Knowledge', driveFolderName: '02 Sindh General Knowledge', order: 2 },
      { topicId: 'topic_gk_agriculture_sau', name: 'Agriculture & SAU Facts', driveFolderName: '03 Agriculture & SAU Facts', order: 3 },
      { topicId: 'topic_gk_current_affairs', name: 'Current Affairs', driveFolderName: '04 Current Affairs', order: 4 },
      { topicId: 'topic_gk_world_geography', name: 'World Geography & Capitals', driveFolderName: '05 World Geography & Capitals', order: 5 },
      { topicId: 'topic_gk_islamiat_ethics', name: 'Islamiat & Ethics Basics', driveFolderName: '06 Islamiat & Ethics Basics', order: 6 },
      { topicId: 'topic_gk_everyday_science', name: 'Everyday Science', driveFolderName: '07 Everyday Science', order: 7 },
    ],
  },
  {
    subjectId: 'subj_mathematics',
    name: 'Mathematics',
    driveFolderName: '06 Mathematics',
    order: 6,
    topics: [
      { topicId: 'topic_math_algebra_equations', name: 'Algebra & Equations', driveFolderName: '01 Algebra & Equations', order: 1 },
      { topicId: 'topic_math_matrices_determinants', name: 'Matrices & Determinants', driveFolderName: '02 Matrices & Determinants', order: 2 },
      { topicId: 'topic_math_trigonometry', name: 'Trigonometry', driveFolderName: '03 Trigonometry', order: 3 },
      { topicId: 'topic_math_calculus_basics', name: 'Limits, Derivatives & Integration', driveFolderName: '04 Limits, Derivatives & Integration', order: 4 },
      { topicId: 'topic_math_probability_stats', name: 'Probability & Statistics', driveFolderName: '05 Probability & Statistics', order: 5 },
    ],
  },
];
